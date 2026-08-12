/**
 * Multi-Spot 3D Casino Blackjack Engine (Matching Reference Image)
 */
class BlackjackGame {
    constructor(containerId, getBalanceFn, setBalanceFn, addHistoryFn) {
        this.container = document.getElementById(containerId);
        this.getBalance = getBalanceFn;
        this.setBalance = setBalanceFn;
        this.addHistory = addHistoryFn;

        this.deck = [];
        this.numDecks = 6;

        this.dealerHand = [];

        // 2 Spots: Spot 0 (PLAYER 1), Spot 1 (PLAYER 2)
        this.spots = [
            { name: 'PLAYER 1', bet: 0, hand: [], status: 'IDLE' },
            { name: 'PLAYER 2', bet: 0, hand: [], status: 'IDLE' }
        ];
        this.activeSpotIdx = 0;

        this.selectedChipValue = 25;
        this.gameState = 'BETTING'; // 'BETTING', 'DEALING', 'PLAYER_TURN', 'DEALER_TURN', 'ROUND_END'

        this.initShoe();
        this.initDOM();
    }

    initShoe() {
        const suits = ['♠', '♥', '♦', '♣'];
        const ranks = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'];
        
        this.deck = [];
        for (let d = 0; d < this.numDecks; d++) {
            for (const suit of suits) {
                for (const rank of ranks) {
                    let value = parseInt(rank, 10);
                    if (['J', 'Q', 'K'].includes(rank)) value = 10;
                    if (rank === 'A') value = 11;

                    this.deck.push({
                        suit,
                        rank,
                        value,
                        isRed: suit === '♥' || suit === '♦'
                    });
                }
            }
        }
        this.shuffleShoe();
    }

    shuffleShoe() {
        for (let i = this.deck.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [this.deck[i], this.deck[j]] = [this.deck[j], this.deck[i]];
        }
    }

    drawCard() {
        if (this.deck.length < 40) {
            this.initShoe();
        }
        return this.deck.pop();
    }

    initDOM() {
        this.container.innerHTML = `
            <div class="bj-stage" id="bj-table-felt">
                <!-- Table Filigree Rules -->
                <div class="bj-table-rules-text">
                    BLACKJACK PAYS 3:2 &bull; INSURANCE PAYS 2:1
                </div>

                <!-- Dealer Area -->
                <div class="bj-dealer-area">
                    <div class="bj-hand-label">DEALER <span id="bj-dealer-score" class="bj-score-badge">0</span></div>
                    <div id="bj-dealer-cards" class="bj-cards-row"></div>
                </div>

                <!-- Result Overlay Banner -->
                <div id="bj-result-overlay" class="bj-result-overlay hidden">
                    <span id="bj-result-text">WINNER!</span>
                </div>

                <!-- Multi-Spot Players Area (PLAYER 1 & PLAYER 2) -->
                <div class="bj-multi-spots-area">
                    <!-- Spot 1: PLAYER 1 -->
                    <div class="bj-spot-box" id="bj-spot-box-0">
                        <div class="bj-spot-badge" id="bj-spot-badge-0">PLAYER 1: <strong id="bj-score-val-0">0</strong></div>
                        <div id="bj-cards-row-0" class="bj-cards-row"></div>
                        <div class="bj-bet-circle" id="bj-bet-circle-0" title="PLAYER 1 Bahis">
                            <div id="bj-bet-stack-0" class="chip-stack"></div>
                            <span class="bj-bet-label">P1: <strong id="bj-bet-amt-0">0</strong></span>
                        </div>
                    </div>

                    <!-- Spot 2: PLAYER 2 -->
                    <div class="bj-spot-box" id="bj-spot-box-1">
                        <div class="bj-spot-badge" id="bj-spot-badge-1">PLAYER 2: <strong id="bj-score-val-1">0</strong></div>
                        <div id="bj-cards-row-1" class="bj-cards-row"></div>
                        <div class="bj-bet-circle" id="bj-bet-circle-1" title="PLAYER 2 Bahis">
                            <div id="bj-bet-stack-1" class="chip-stack"></div>
                            <span class="bj-bet-label">P2: <strong id="bj-bet-amt-1">0</strong></span>
                        </div>
                    </div>
                </div>
            </div>
        `;

        this.dealerCardsEl = document.getElementById('bj-dealer-cards');
        this.dealerScoreEl = document.getElementById('bj-dealer-score');
        this.resultOverlayEl = document.getElementById('bj-result-overlay');
        this.resultTextEl = document.getElementById('bj-result-text');

        this.spotBoxes = [
            document.getElementById('bj-spot-box-0'),
            document.getElementById('bj-spot-box-1')
        ];
        this.spotBadges = [
            document.getElementById('bj-spot-badge-0'),
            document.getElementById('bj-spot-badge-1')
        ];
        this.scoreValEls = [
            document.getElementById('bj-score-val-0'),
            document.getElementById('bj-score-val-1')
        ];
        this.cardsRowEls = [
            document.getElementById('bj-cards-row-0'),
            document.getElementById('bj-cards-row-1')
        ];
        this.betAmtEls = [
            document.getElementById('bj-bet-amt-0'),
            document.getElementById('bj-bet-amt-1')
        ];
        this.betStackEls = [
            document.getElementById('bj-bet-stack-0'),
            document.getElementById('bj-bet-stack-1')
        ];

        // Click to place bet on Spot 1 or Spot 2
        document.getElementById('bj-bet-circle-0').addEventListener('click', (e) => {
            e.stopPropagation();
            this.placeChipOnSpot(0);
        });
        document.getElementById('bj-bet-circle-1').addEventListener('click', (e) => {
            e.stopPropagation();
            this.placeChipOnSpot(1);
        });
    }

    setSelectedChip(val) {
        this.selectedChipValue = parseInt(val, 10);
    }

    placeChipOnSpot(spotIdx) {
        if (this.gameState !== 'BETTING') return;
        const currentBalance = this.getBalance();
        if (currentBalance < this.selectedChipValue) return;

        this.setBalance(currentBalance - this.selectedChipValue);
        this.spots[spotIdx].bet += this.selectedChipValue;
        this.renderSpotStack(spotIdx);

        try { if (window.rouletteAudio) window.rouletteAudio.playChipSound(); } catch(e) {}
        this.updateActionButtons();
    }

    renderSpotStack(spotIdx) {
        const bet = this.spots[spotIdx].bet;
        this.betAmtEls[spotIdx].textContent = bet.toLocaleString();
        this.betStackEls[spotIdx].innerHTML = '';

        if (bet > 0) {
            const topChipVal = this.getChipColorClass(bet);
            const token = document.createElement('div');
            token.className = `chip-token chip-${topChipVal}`;
            const countText = bet >= 1000 ? (bet/1000).toFixed(1)+'k' : bet;
            token.innerHTML = `<span>${countText}</span>`;
            this.betStackEls[spotIdx].appendChild(token);
        }
    }

    getChipColorClass(val) {
        if (val >= 500) return '500';
        if (val >= 100) return '100';
        if (val >= 25) return '25';
        if (val >= 5) return '5';
        return '1';
    }

    clearBet() {
        if (this.gameState !== 'BETTING') return;
        let refunded = 0;
        this.spots.forEach(spot => {
            refunded += spot.bet;
            spot.bet = 0;
        });
        if (refunded > 0) {
            this.setBalance(this.getBalance() + refunded);
            this.renderSpotStack(0);
            this.renderSpotStack(1);
            try { if (window.rouletteAudio) window.rouletteAudio.playChipSound(); } catch(e) {}
        }
        this.updateActionButtons();
    }

    calculateHand(hand) {
        let total = 0;
        let aces = 0;

        for (const card of hand) {
            if (card.rank === 'A') {
                aces++;
                total += 11;
            } else {
                total += card.value;
            }
        }

        while (total > 21 && aces > 0) {
            total -= 10;
            aces--;
        }

        const isSoft = aces > 0;
        const isBust = total > 21;
        const isBlackjack = hand.length === 2 && total === 21;

        return { total, isSoft, isBust, isBlackjack };
    }

    getActiveSpotIndices() {
        const indices = [];
        this.spots.forEach((s, idx) => {
            if (s.bet > 0) indices.push(idx);
        });
        return indices;
    }

    async deal() {
        if (this.gameState !== 'BETTING') return;

        // Auto-place bet on Spot 0 if all bets are 0
        if (this.spots[0].bet === 0 && this.spots[1].bet === 0) {
            const chipToUse = Math.min(this.selectedChipValue, this.getBalance());
            if (chipToUse <= 0) return;
            this.placeChipOnSpot(0);
        }

        const activeIndices = this.getActiveSpotIndices();
        if (activeIndices.length === 0) return;

        this.gameState = 'DEALING';
        this.resultOverlayEl.classList.add('hidden');

        // Reset hands & DOM
        this.dealerHand = [];
        this.dealerCardsEl.innerHTML = '';

        this.spots.forEach((spot, idx) => {
            spot.hand = [];
            this.cardsRowEls[idx].innerHTML = '';
            if (spot.bet > 0) {
                this.spotBoxes[idx].classList.remove('is-inactive-spot');
            } else {
                this.spotBoxes[idx].classList.add('is-inactive-spot');
            }
        });

        this.updateActionButtons();

        // Deal 1st card to active spots
        for (const idx of activeIndices) {
            await this.addCardToHand(this.spots[idx].hand, this.cardsRowEls[idx], false);
        }
        // Deal 1st card to Dealer (Up)
        await this.addCardToHand(this.dealerHand, this.dealerCardsEl, false);

        // Deal 2nd card to active spots
        for (const idx of activeIndices) {
            await this.addCardToHand(this.spots[idx].hand, this.cardsRowEls[idx], false);
        }
        // Deal 2nd card to Dealer (Hidden)
        await this.addCardToHand(this.dealerHand, this.dealerCardsEl, true);

        this.updateScores();

        // Set first active spot for player turn
        this.activeSpotIdx = activeIndices[0];
        this.highlightActiveSpot();

        this.gameState = 'PLAYER_TURN';
        this.updateActionButtons();
    }

    highlightActiveSpot() {
        this.spotBoxes.forEach((box, idx) => {
            if (idx === this.activeSpotIdx && this.spots[idx].bet > 0) {
                box.classList.add('is-turn-spot');
            } else {
                box.classList.remove('is-turn-spot');
            }
        });
    }

    async addCardToHand(hand, containerEl, isHidden = false) {
        const card = this.drawCard();
        card.isHidden = isHidden;
        hand.push(card);

        const cardEl = document.createElement('div');
        cardEl.className = `bj-card ${card.isRed ? 'card-red' : 'card-black'} ${isHidden ? 'card-hidden' : ''}`;
        
        if (isHidden) {
            cardEl.innerHTML = `<div class="card-back"></div>`;
        } else {
            cardEl.innerHTML = `
                <div class="card-corner top-left">
                    <span>${card.rank}</span>
                    <span class="suit">${card.suit}</span>
                </div>
                <div class="card-center-suit">${card.suit}</div>
                <div class="card-corner bottom-right">
                    <span>${card.rank}</span>
                    <span class="suit">${card.suit}</span>
                </div>
            `;
        }

        containerEl.appendChild(cardEl);
        try { if (window.rouletteAudio) window.rouletteAudio.playCardSlideSound(); } catch(e) {}
        await new Promise(res => setTimeout(res, 260));
    }

    async revealDealerCard() {
        if (this.dealerHand.length >= 2 && this.dealerHand[1].isHidden) {
            this.dealerHand[1].isHidden = false;
            const hiddenCardEl = this.dealerCardsEl.children[1];
            const card = this.dealerHand[1];

            if (hiddenCardEl) {
                hiddenCardEl.classList.remove('card-hidden');
                hiddenCardEl.innerHTML = `
                    <div class="card-corner top-left">
                        <span>${card.rank}</span>
                        <span class="suit">${card.suit}</span>
                    </div>
                    <div class="card-center-suit">${card.suit}</div>
                    <div class="card-corner bottom-right">
                        <span>${card.rank}</span>
                        <span class="suit">${card.suit}</span>
                    </div>
                `;
            }

            try { if (window.rouletteAudio) window.rouletteAudio.playCardFlipSound(); } catch(e) {}
            this.updateScores(true);
            await new Promise(res => setTimeout(res, 350));
        }
    }

    updateScores(revealAll = false) {
        this.spots.forEach((spot, idx) => {
            if (spot.hand.length > 0) {
                const evalResult = this.calculateHand(spot.hand);
                this.scoreValEls[idx].textContent = evalResult.total;
            } else {
                this.scoreValEls[idx].textContent = '0';
            }
        });

        if (revealAll || (this.dealerHand.length > 0 && !this.dealerHand[1].isHidden)) {
            const dEval = this.calculateHand(this.dealerHand);
            this.dealerScoreEl.textContent = dEval.total;
        } else if (this.dealerHand.length > 0) {
            this.dealerScoreEl.textContent = this.dealerHand[0].value;
        }
    }

    async hit() {
        if (this.gameState !== 'PLAYER_TURN') return;

        const spot = this.spots[this.activeSpotIdx];
        await this.addCardToHand(spot.hand, this.cardsRowEls[this.activeSpotIdx], false);
        this.updateScores();

        const evalResult = this.calculateHand(spot.hand);
        if (evalResult.isBust || evalResult.total === 21) {
            await this.nextSpotOrDealer();
        }
    }

    async doubleDown() {
        if (this.gameState !== 'PLAYER_TURN') return;
        const spot = this.spots[this.activeSpotIdx];
        if (spot.hand.length !== 2) return;

        const currentBalance = this.getBalance();
        if (currentBalance < spot.bet) return;

        this.setBalance(currentBalance - spot.bet);
        spot.bet *= 2;
        this.renderSpotStack(this.activeSpotIdx);

        await this.addCardToHand(spot.hand, this.cardsRowEls[this.activeSpotIdx], false);
        this.updateScores();

        await this.nextSpotOrDealer();
    }

    async stand() {
        if (this.gameState !== 'PLAYER_TURN') return;
        await this.nextSpotOrDealer();
    }

    async nextSpotOrDealer() {
        const activeIndices = this.getActiveSpotIndices();
        const currentPos = activeIndices.indexOf(this.activeSpotIdx);

        if (currentPos !== -1 && currentPos < activeIndices.length - 1) {
            // Advance to next active player spot
            this.activeSpotIdx = activeIndices[currentPos + 1];
            this.highlightActiveSpot();
            this.updateActionButtons();
        } else {
            // All player turn spots done -> Dealer Turn!
            this.gameState = 'DEALER_TURN';
            this.spotBoxes.forEach(b => b.classList.remove('is-turn-spot'));
            this.updateActionButtons();

            await this.revealDealerCard();

            let dEval = this.calculateHand(this.dealerHand);

            // Check if any non-busted player spots exist
            let hasLivePlayer = false;
            for (const idx of activeIndices) {
                if (!this.calculateHand(this.spots[idx].hand).isBust) {
                    hasLivePlayer = true;
                    break;
                }
            }

            if (hasLivePlayer) {
                while (dEval.total < 17 || (dEval.total === 17 && dEval.isSoft)) {
                    await this.addCardToHand(this.dealerHand, this.dealerCardsEl, false);
                    this.updateScores(true);
                    dEval = this.calculateHand(this.dealerHand);
                }
            }

            this.evaluateRoundResults(dEval);
        }
    }

    evaluateRoundResults(dEval) {
        let totalReturn = 0;
        const activeIndices = this.getActiveSpotIndices();
        const summaryParts = [];

        activeIndices.forEach(idx => {
            const spot = this.spots[idx];
            const pEval = this.calculateHand(spot.hand);
            const bet = spot.bet;
            let tag = 'L';

            if (!pEval.isBust) {
                if (pEval.isBlackjack && !dEval.isBlackjack) {
                    totalReturn += Math.floor(bet * 2.5); // 3:2 payout
                    tag = 'W (BJ)';
                } else if (dEval.isBust || pEval.total > dEval.total) {
                    totalReturn += bet * 2;
                    tag = 'W';
                } else if (pEval.total === dEval.total) {
                    totalReturn += bet * 1;
                    tag = 'Push';
                }
            }

            summaryParts.push(`P${idx + 1}: ${pEval.total} | D: ${dEval.total} (${tag})`);
        });

        if (totalReturn > 0) {
            this.setBalance(this.getBalance() + totalReturn);
        }

        const logMsg = summaryParts.join(' • ');
        const isWin = summaryParts.some(s => s.includes('(W)'));

        this.resultTextEl.textContent = isWin ? `WINNER! (+${totalReturn.toLocaleString()} CHIPS)` : 'ROUND COMPLETED';
        this.resultOverlayEl.classList.remove('hidden');

        try {
            if (isWin) {
                if (window.rouletteAudio) window.rouletteAudio.playWinSound();
                this.addHistory({ num: 'BJ', color: 'green' });
            } else {
                if (window.rouletteAudio) window.rouletteAudio.playLossSound();
                this.addHistory({ num: 'LOST', color: 'red' });
            }
        } catch(e) {}

        setTimeout(() => {
            this.gameState = 'BETTING';
            this.spots.forEach((s, i) => {
                s.bet = 0;
                this.renderSpotStack(i);
            });
            this.updateActionButtons();
        }, 3200);
    }

    updateActionButtons() {
        const btnDeal = document.getElementById('bj-btn-deal');
        const btnHit = document.getElementById('bj-btn-hit');
        const btnStand = document.getElementById('bj-btn-stand');
        const btnDouble = document.getElementById('bj-btn-double');
        const btnClear = document.getElementById('bj-btn-clear');

        if (!btnDeal) return;

        const currentSpot = this.spots[this.activeSpotIdx] || { hand: [], bet: 0 };

        if (this.gameState === 'BETTING') {
            btnDeal.disabled = false;
            btnHit.disabled = true;
            btnStand.disabled = true;
            btnDouble.disabled = true;
            if (btnClear) btnClear.disabled = this.spots[0].bet === 0 && this.spots[1].bet === 0;
        } else if (this.gameState === 'PLAYER_TURN') {
            btnDeal.disabled = true;
            btnHit.disabled = false;
            btnStand.disabled = false;
            btnDouble.disabled = currentSpot.hand.length !== 2 || this.getBalance() < currentSpot.bet;
            if (btnClear) btnClear.disabled = true;
        } else {
            btnDeal.disabled = true;
            btnHit.disabled = true;
            btnStand.disabled = true;
            btnDouble.disabled = true;
            if (btnClear) btnClear.disabled = true;
        }
    }
}

window.BlackjackGame = BlackjackGame;
