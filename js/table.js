/**
 * Interactive European Roulette Betting Table Grid
 */
class RouletteTable {
    constructor(containerId) {
        this.container = document.getElementById(containerId);
        this.selectedChipValue = 25;
        this.bets = new Map(); // key -> { id, type, numbers, chips: [val1, val2...], total }
        this.betHistoryStack = []; // for Undo support
        this.onBetChangeCallback = null;

        this.redNumbers = [1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36];

        this.initDOM();
    }

    initDOM() {
        this.container.innerHTML = '';
        
        const tableWrapper = document.createElement('div');
        tableWrapper.className = 'roulette-felt-grid';

        // 0 cell
        const zeroCell = document.createElement('div');
        zeroCell.className = 'felt-cell felt-zero';
        zeroCell.dataset.betType = 'straight';
        zeroCell.dataset.numbers = '0';
        zeroCell.innerHTML = '<span>0</span>';
        tableWrapper.appendChild(zeroCell);

        // Numbers 1-36 in 3 rows x 12 columns
        // Standard European layout: Row 1 = 3,6,9..36; Row 2 = 2,5,8..35; Row 3 = 1,4,7..34
        const numbersGrid = document.createElement('div');
        numbersGrid.className = 'felt-numbers-grid';

        for (let row = 3; row >= 1; row--) {
            for (let col = 0; col < 12; col++) {
                const num = col * 3 + row;
                const numCell = document.createElement('div');
                const isRed = this.redNumbers.includes(num);
                numCell.className = `felt-cell felt-number ${isRed ? 'is-red' : 'is-black'}`;
                numCell.dataset.betType = 'straight';
                numCell.dataset.numbers = num.toString();
                numCell.innerHTML = `<span>${num}</span>`;
                numbersGrid.appendChild(numCell);
            }
        }
        tableWrapper.appendChild(numbersGrid);

        // 2:1 Column Bets (on the right)
        const colGrid = document.createElement('div');
        colGrid.className = 'felt-col-grid';
        
        const col1 = [3, 6, 9, 12, 15, 18, 21, 24, 27, 30, 33, 36];
        const col2 = [2, 5, 8, 11, 14, 17, 20, 23, 26, 29, 32, 35];
        const col3 = [1, 4, 7, 10, 13, 16, 19, 22, 25, 28, 31, 34];

        [
            { label: '2:1', type: 'column', nums: col1 },
            { label: '2:1', type: 'column', nums: col2 },
            { label: '2:1', type: 'column', nums: col3 }
        ].forEach((colBet, idx) => {
            const cell = document.createElement('div');
            cell.className = 'felt-cell felt-outside felt-column-cell';
            cell.dataset.betType = 'column';
            cell.dataset.numbers = colBet.nums.join(',');
            cell.dataset.columnIdx = idx + 1;
            cell.innerHTML = `<span>${colBet.label}</span>`;
            colGrid.appendChild(cell);
        });
        tableWrapper.appendChild(colGrid);

        // Dozens Bets (1st 12, 2nd 12, 3rd 12)
        const dozensGrid = document.createElement('div');
        dozensGrid.className = 'felt-dozens-grid';
        [
            { label: '1st 12', nums: Array.from({length: 12}, (_, i) => i + 1) },
            { label: '2nd 12', nums: Array.from({length: 12}, (_, i) => i + 13) },
            { label: '3rd 12', nums: Array.from({length: 12}, (_, i) => i + 25) }
        ].forEach(doz => {
            const cell = document.createElement('div');
            cell.className = 'felt-cell felt-outside felt-dozen-cell';
            cell.dataset.betType = 'dozen';
            cell.dataset.numbers = doz.nums.join(',');
            cell.innerHTML = `<span>${doz.label}</span>`;
            dozensGrid.appendChild(cell);
        });
        tableWrapper.appendChild(dozensGrid);

        // Outside Bets Bottom Row (1-18, EVEN, RED, BLACK, ODD, 19-36)
        const outsideGrid = document.createElement('div');
        outsideGrid.className = 'felt-outside-grid';
        [
            { label: '1 - 18', type: 'low', nums: Array.from({length: 18}, (_, i) => i + 1) },
            { label: 'EVEN', type: 'even', nums: Array.from({length: 36}, (_, i) => i + 1).filter(n => n % 2 === 0) },
            { label: 'RED', type: 'red', isRedIcon: true, nums: this.redNumbers },
            { label: 'BLACK', type: 'black', isBlackIcon: true, nums: Array.from({length: 36}, (_, i) => i + 1).filter(n => !this.redNumbers.includes(n)) },
            { label: 'ODD', type: 'odd', nums: Array.from({length: 36}, (_, i) => i + 1).filter(n => n % 2 !== 0) },
            { label: '19 - 36', type: 'high', nums: Array.from({length: 18}, (_, i) => i + 19) }
        ].forEach(out => {
            const cell = document.createElement('div');
            let iconHtml = '';
            if (out.isRedIcon) iconHtml = '<span class="rhombus red-rhombus"></span>';
            if (out.isBlackIcon) iconHtml = '<span class="rhombus black-rhombus"></span>';
            
            cell.className = `felt-cell felt-outside felt-bottom-outside ${out.type}`;
            cell.dataset.betType = out.type;
            cell.dataset.numbers = out.nums.join(',');
            cell.innerHTML = `${iconHtml}<span>${out.label}</span>`;
            outsideGrid.appendChild(cell);
        });
        tableWrapper.appendChild(outsideGrid);

        this.container.appendChild(tableWrapper);

        // Attach click listeners to felt cells
        this.container.querySelectorAll('.felt-cell').forEach(cell => {
            cell.addEventListener('click', (e) => this.handleCellClick(e, cell));
        });
    }

    setSelectedChip(value) {
        this.selectedChipValue = parseInt(value, 10);
    }

    handleCellClick(e, cell) {
        const betType = cell.dataset.betType;
        const numbers = cell.dataset.numbers.split(',').map(n => parseInt(n, 10));
        const betKey = `${betType}_${cell.dataset.numbers}`;

        this.addChipToBet(betKey, betType, numbers, this.selectedChipValue, cell);
    }

    addChipToBet(betKey, betType, numbers, chipVal, targetElement) {
        if (!this.bets.has(betKey)) {
            this.bets.set(betKey, {
                id: betKey,
                type: betType,
                numbers: numbers,
                chips: [],
                total: 0,
                element: targetElement
            });
        }

        const bet = this.bets.get(betKey);
        bet.chips.push(chipVal);
        bet.total += chipVal;

        this.betHistoryStack.push({ betKey, chipVal });

        this.renderChipsOnCell(bet);

        if (window.rouletteAudio) {
            window.rouletteAudio.playChipSound();
        }

        if (this.onBetChangeCallback) {
            this.onBetChangeCallback(this.getTotalBetAmount());
        }
    }

    renderChipsOnCell(bet) {
        // Remove existing chip stack if any
        let stackEl = bet.element.querySelector('.chip-stack');
        if (!stackEl) {
            stackEl = document.createElement('div');
            stackEl.className = 'chip-stack';
            bet.element.appendChild(stackEl);
        }

        stackEl.innerHTML = '';
        
        // Show highest top chip with total badge
        const topChipVal = this.getChipColorClass(bet.chips[bet.chips.length - 1]);
        const chipToken = document.createElement('div');
        chipToken.className = `chip-token chip-${topChipVal}`;
        
        const countText = bet.total >= 1000 ? `${(bet.total/1000).toFixed(1)}k` : bet.total;
        chipToken.innerHTML = `<span>${countText}</span>`;
        stackEl.appendChild(chipToken);
    }

    getChipColorClass(val) {
        if (val >= 500) return '500';
        if (val >= 100) return '100';
        if (val >= 25) return '25';
        if (val >= 5) return '5';
        return '1';
    }

    getTotalBetAmount() {
        let total = 0;
        this.bets.forEach(b => total += b.total);
        return total;
    }

    doubleBets() {
        const historyCopy = [];
        this.bets.forEach((bet) => {
            const currentTotal = bet.total;
            bet.chips.push(currentTotal);
            bet.total += currentTotal;
            historyCopy.push({ betKey: bet.id, chipVal: currentTotal });
            this.renderChipsOnCell(bet);
        });
        if (historyCopy.length > 0) {
            this.betHistoryStack.push(...historyCopy);
            if (window.rouletteAudio) window.rouletteAudio.playChipSound();
            if (this.onBetChangeCallback) this.onBetChangeCallback(this.getTotalBetAmount());
        }
    }

    undoLastBet() {
        if (this.betHistoryStack.length === 0) return;
        const last = this.betHistoryStack.pop();
        const bet = this.bets.get(last.betKey);

        if (bet) {
            const idx = bet.chips.lastIndexOf(last.chipVal);
            if (idx !== -1) {
                bet.chips.splice(idx, 1);
                bet.total -= last.chipVal;
            }

            if (bet.total <= 0) {
                if (bet.element.querySelector('.chip-stack')) {
                    bet.element.querySelector('.chip-stack').remove();
                }
                this.bets.delete(last.betKey);
            } else {
                this.renderChipsOnCell(bet);
            }
            if (window.rouletteAudio) window.rouletteAudio.playChipSound();
            if (this.onBetChangeCallback) this.onBetChangeCallback(this.getTotalBetAmount());
        }
    }

    clearAllBets() {
        this.bets.forEach(bet => {
            const stack = bet.element.querySelector('.chip-stack');
            if (stack) stack.remove();
        });
        this.bets.clear();
        this.betHistoryStack = [];
        if (window.rouletteAudio) window.rouletteAudio.playChipSound();
        if (this.onBetChangeCallback) this.onBetChangeCallback(this.getTotalBetAmount());
    }

    highlightWinningCell(winningNumber) {
        this.container.querySelectorAll('.felt-cell').forEach(cell => cell.classList.remove('is-winning'));
        this.container.querySelectorAll(`[data-numbers]`).forEach(cell => {
            const nums = cell.dataset.numbers.split(',').map(n => parseInt(n, 10));
            if (nums.includes(winningNumber)) {
                cell.classList.add('is-winning');
            }
        });
    }

    calculatePayouts(winningNumber) {
        let totalWin = 0;

        this.bets.forEach(bet => {
            if (bet.numbers.includes(winningNumber)) {
                const count = bet.numbers.length;
                let multiplier = 0;

                switch (bet.type) {
                    case 'straight': multiplier = 35; break; // 35:1
                    case 'split': multiplier = 17; break;    // 17:1
                    case 'street': multiplier = 11; break;   // 11:1
                    case 'corner': multiplier = 8; break;    // 8:1
                    case 'line': multiplier = 5; break;      // 5:1
                    case 'dozen': multiplier = 2; break;     // 2:1
                    case 'column': multiplier = 2; break;    // 2:1
                    case 'red':
                    case 'black':
                    case 'even':
                    case 'odd':
                    case 'low':
                    case 'high': multiplier = 1; break;      // 1:1
                }
                // Return original bet + winnings
                totalWin += bet.total + (bet.total * multiplier);
            }
        });

        return totalWin;
    }
}

window.RouletteTable = RouletteTable;
