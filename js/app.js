/**
 * Grand Casino Royale - Unified App Controller (Roulette & Deluxe Blackjack)
 */
document.addEventListener('DOMContentLoaded', () => {
    // 1. Shared State
    let balance = 15480;
    let currentMode = 'roulette';
    let history = [
        { num: 22, color: 'red' },
        { num: 7, color: 'red' },
        { num: 35, color: 'black' },
        { num: 0, color: 'green' },
        { num: 12, color: 'red' }
    ];

    const redNumbers = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]);

    // 2. DOM Elements
    const gameContainer = document.getElementById('game-container');
    const balanceEl = document.getElementById('player-balance');
    const historyListEl = document.getElementById('history-list');
    const btnRefill = document.getElementById('btn-refill');

    const tabRoulette = document.getElementById('tab-roulette');
    const tabBlackjack = document.getElementById('tab-blackjack');
    const rouletteView = document.getElementById('roulette-stage-view');
    const blackjackView = document.getElementById('blackjack-stage-view');

    const rouletteActionGroup = document.getElementById('roulette-action-group');
    const blackjackActionGroup = document.getElementById('blackjack-action-group');

    const chipButtons = document.querySelectorAll('.chip-selector-btn');

    // Roulette Controls
    const spinBadgeEl = document.getElementById('spin-status-badge');
    const spinBadgeText = document.getElementById('spin-badge-text');
    const btnSpin = document.getElementById('btn-spin');
    const btnDouble = document.getElementById('btn-double');
    const btnClear = document.getElementById('btn-clear');
    const btnUndo = document.getElementById('btn-undo');

    // Blackjack Controls
    const bjBtnDeal = document.getElementById('bj-btn-deal');
    const bjBtnHit = document.getElementById('bj-btn-hit');
    const bjBtnStand = document.getElementById('bj-btn-stand');
    const bjBtnDouble = document.getElementById('bj-btn-double');
    const bjBtnSplit = document.getElementById('bj-btn-split');
    const bjBtnSurrender = document.getElementById('bj-btn-surrender');
    const bjBtnClear = document.getElementById('bj-btn-clear');

    let isSpinning = false;

    // 3. Shared Helpers
    function updateBalanceDisplay() {
        balanceEl.textContent = `${balance.toLocaleString()} CHIPS`;
    }

    function addHistoryItem(item) {
        history.unshift(item);
        renderHistory();
    }

    function renderHistory() {
        historyListEl.innerHTML = '';
        history.slice(0, 7).forEach(item => {
            const badge = document.createElement('div');
            const colorClass = item.color === 'red' ? 'hist-red' : (item.color === 'green' ? 'hist-green' : 'hist-black');
            const letter = item.color === 'red' ? 'R' : (item.color === 'green' ? 'G' : 'B');
            
            badge.className = `history-item ${colorClass}`;
            badge.innerHTML = `<span class="hist-num">${item.num}</span><span class="hist-tag">${letter}</span>`;
            historyListEl.appendChild(badge);
        });
    }

    updateBalanceDisplay();
    renderHistory();

    // 4. Initialize Game Engines
    const wheel = new RouletteWheel('roulette-wheel-canvas');
    const table = new RouletteTable('roulette-table-container');

    const blackjack = new BlackjackGame(
        'blackjack-container',
        () => balance,
        (newBal) => {
            balance = newBal;
            updateBalanceDisplay();
        },
        (histItem) => addHistoryItem(histItem)
    );

    blackjack.updateActionButtons();

    // 5. Lobby Switcher Logic
    tabRoulette.addEventListener('click', () => switchMode('roulette'));
    tabBlackjack.addEventListener('click', () => switchMode('blackjack'));

    function switchMode(mode) {
        if (currentMode === mode || isSpinning || (blackjack && blackjack.gameState !== 'BETTING')) return;

        currentMode = mode;

        if (mode === 'roulette') {
            tabRoulette.classList.add('is-active');
            tabBlackjack.classList.remove('is-active');
            rouletteView.classList.remove('hidden-stage');
            blackjackView.classList.add('hidden-stage');
            rouletteActionGroup.classList.remove('hidden-stage');
            blackjackActionGroup.classList.add('hidden-stage');
            gameContainer.classList.remove('mode-blackjack');
        } else {
            tabBlackjack.classList.add('is-active');
            tabRoulette.classList.remove('is-active');
            blackjackView.classList.remove('hidden-stage');
            rouletteView.classList.add('hidden-stage');
            blackjackActionGroup.classList.remove('hidden-stage');
            rouletteActionGroup.classList.add('hidden-stage');
            gameContainer.classList.add('mode-blackjack');
            blackjack.updateActionButtons();
        }

        try { if (window.rouletteAudio) window.rouletteAudio.playClickSound(); } catch(e) {}
    }

    // 6. Shared Chip Selector
    chipButtons.forEach(btn => {
        btn.addEventListener('click', () => {
            chipButtons.forEach(b => b.classList.remove('is-selected'));
            btn.classList.add('is-selected');
            const chipVal = btn.dataset.chipValue;
            table.setSelectedChip(chipVal);
            blackjack.setSelectedChip(chipVal);
            try { if (window.rouletteAudio) window.rouletteAudio.playClickSound(); } catch(e) {}
        });
    });

    if (btnRefill) {
        btnRefill.addEventListener('click', () => {
            balance += 5000;
            updateBalanceDisplay();
            updateSpinButtonState(table.getTotalBetAmount());
            try { if (window.rouletteAudio) window.rouletteAudio.playWinSound(); } catch(e) {}
        });
    }

    // 7. Roulette Bindings
    table.onBetChangeCallback = (totalBet) => {
        updateSpinButtonState(totalBet);
    };

    function updateSpinButtonState(totalBet) {
        if (isSpinning) {
            btnSpin.disabled = true;
            return;
        }
        btnSpin.disabled = totalBet <= 0 || totalBet > balance;
    }

    btnDouble.addEventListener('click', () => {
        if (isSpinning) return;
        const currentBet = table.getTotalBetAmount();
        if (currentBet > 0 && balance >= currentBet * 2) {
            table.doubleBets();
        }
    });

    btnClear.addEventListener('click', () => {
        if (isSpinning) return;
        table.clearAllBets();
    });

    btnUndo.addEventListener('click', () => {
        if (isSpinning) return;
        table.undoLastBet();
    });

    btnSpin.addEventListener('click', () => {
        const totalBet = table.getTotalBetAmount();
        if (isSpinning || totalBet <= 0 || totalBet > balance) return;

        isSpinning = true;
        balance -= totalBet;
        updateBalanceDisplay();
        btnSpin.disabled = true;

        spinBadgeEl.classList.remove('hidden');
        spinBadgeText.textContent = 'Spinning... Results in 5s';

        const winningNumber = Math.floor(Math.random() * 37);

        wheel.spinTo(
            winningNumber,
            (winNum) => {
                const winColor = num => num === 0 ? 'green' : (redNumbers.has(num) ? 'red' : 'black');
                const color = winColor(winNum);
                
                table.highlightWinningCell(winNum);
                const payout = table.calculatePayouts(winNum);

                balance += payout;
                updateBalanceDisplay();

                addHistoryItem({ num: winNum, color });

                if (payout > 0) {
                    spinBadgeText.textContent = `WINNER: ${winNum} ${color.toUpperCase()}! (+${payout.toLocaleString()} CHIPS)`;
                    try { if (window.rouletteAudio) window.rouletteAudio.playWinSound(); } catch(e) {}
                } else {
                    spinBadgeText.textContent = `RESULT: ${winNum} ${color.toUpperCase()}`;
                    try { if (window.rouletteAudio) window.rouletteAudio.playLossSound(); } catch(e) {}
                }

                setTimeout(() => {
                    isSpinning = false;
                    spinBadgeEl.classList.add('hidden');
                    updateSpinButtonState(table.getTotalBetAmount());
                }, 3500);
            },
            (secondsLeft) => {
                spinBadgeText.textContent = `Spinning... Results in ${secondsLeft}s`;
            }
        );
    });

    // 8. Deluxe Blackjack Bindings
    if (bjBtnDeal) bjBtnDeal.addEventListener('click', () => blackjack.deal());
    if (bjBtnHit) bjBtnHit.addEventListener('click', () => blackjack.hit());
    if (bjBtnStand) bjBtnStand.addEventListener('click', () => blackjack.stand());
    if (bjBtnDouble) bjBtnDouble.addEventListener('click', () => blackjack.doubleDown());
    if (bjBtnSplit) bjBtnSplit.addEventListener('click', () => blackjack.split());
    if (bjBtnSurrender) bjBtnSurrender.addEventListener('click', () => blackjack.surrender());
    if (bjBtnClear) bjBtnClear.addEventListener('click', () => blackjack.clearBet());
});
