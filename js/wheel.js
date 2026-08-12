/**
 * 3D Physics Canvas European Roulette Wheel
 */
class RouletteWheel {
    constructor(canvasId) {
        this.canvas = document.getElementById(canvasId);
        this.ctx = this.canvas.getContext('2d');

        // European layout order
        this.numbers = [
            0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30,
            8, 23, 10, 5, 24, 16, 33, 1, 20, 14, 31, 9, 22, 18, 29, 7,
            28, 12, 35, 3, 26
        ];

        this.redNumbers = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]);

        // State
        this.wheelAngle = 0;
        this.wheelSpeed = 0;
        this.ballAngle = 0;
        this.ballRadiusRatio = 0.88; // relative to wheel outer radius
        this.ballSpeed = 0;
        this.ballBounceOffset = 0;

        this.isSpinning = false;
        this.targetNumber = null;
        this.onSpinEndCallback = null;
        this.onProgressCallback = null;

        this.resize();
        window.addEventListener('resize', () => this.resize());
        this.startRenderLoop();
    }

    resize() {
        const rect = this.canvas.parentElement.getBoundingClientRect();
        this.width = rect.width || 480;
        this.height = rect.height || 480;
        
        const dpr = window.devicePixelRatio || 1;
        this.canvas.width = this.width * dpr;
        this.canvas.height = this.height * dpr;
        this.ctx.scale(dpr, dpr);

        this.centerX = this.width / 2;
        this.centerY = this.height / 2;
        this.radius = Math.min(this.width, this.height) * 0.44;
    }

    getNumberColor(num) {
        if (num === 0) return '#00A859';
        return this.redNumbers.has(num) ? '#D32F2F' : '#1A1C1E';
    }

    spinTo(winningNumber, onSpinEnd, onProgress) {
        if (this.isSpinning) return;

        this.isSpinning = true;
        this.targetNumber = winningNumber;
        this.onSpinEndCallback = onSpinEnd;
        this.onProgressCallback = onProgress;

        const pocketIndex = this.numbers.indexOf(winningNumber);
        const pocketAngleSize = (Math.PI * 2) / this.numbers.length;
        
        // Target angle calculation
        const targetPocketCenterAngle = pocketIndex * pocketAngleSize + pocketAngleSize / 2;

        // Spin parameters (approx 5-6 seconds duration)
        this.totalDuration = 5500;
        this.startTime = performance.now();

        // Initial speeds
        this.wheelSpeed = 0.05 + Math.random() * 0.02; // Initial wheel rotation speed
        this.ballSpeed = -0.22 - Math.random() * 0.04;  // Opposite spin direction
        this.ballRadiusRatio = 0.88; // Starts on outer track

        this.targetPocketCenterAngle = targetPocketCenterAngle;
        this.lastBounceIndex = -1;
    }

    update(currentTime) {
        if (!this.isSpinning) {
            // Slow idle spin
            this.wheelAngle += 0.003;
            return;
        }

        const elapsed = currentTime - this.startTime;
        const progress = Math.min(1, elapsed / this.totalDuration);

        if (this.onProgressCallback) {
            const secondsLeft = Math.ceil((this.totalDuration - elapsed) / 1000);
            this.onProgressCallback(secondsLeft);
        }

        // Easing curves
        const wheelEase = 1 - Math.pow(1 - progress, 3);
        const ballEase = 1 - Math.pow(1 - progress, 2);

        // Update wheel angle
        this.wheelAngle += (1 - wheelEase * 0.9) * 0.04;

        // Ball physics phase:
        // Phase 1 (0% to 65%): Orbiting fast on outer track
        // Phase 2 (65% to 85%): Dropping into pockets, bouncing on dividers
        // Phase 3 (85% to 100%): Settling in target pocket
        if (progress < 0.65) {
            const p1 = progress / 0.65;
            this.ballAngle += (1 - p1 * 0.6) * this.ballSpeed;
            this.ballRadiusRatio = 0.88 - p1 * 0.15;
            this.ballBounceOffset = 0;
        } else if (progress < 0.88) {
            const p2 = (progress - 0.65) / 0.23;
            this.ballRadiusRatio = 0.73 - p2 * 0.18; // Moving into pocket ring

            // Calculate current pocket under ball
            const relativeBallAngle = (this.ballAngle - this.wheelAngle) % (Math.PI * 2);
            const normAngle = (relativeBallAngle + Math.PI * 4) % (Math.PI * 2);
            const currentPocketIdx = Math.floor(normAngle / ((Math.PI * 2) / 37));

            if (currentPocketIdx !== this.lastBounceIndex) {
                this.lastBounceIndex = currentPocketIdx;
                this.ballBounceOffset = (1 - p2) * (6 + Math.random() * 8);
                if (window.rouletteAudio) {
                    window.rouletteAudio.playBallBounceSound(0.9 + Math.random() * 0.3);
                }
            } else {
                this.ballBounceOffset *= 0.8;
            }

            this.ballAngle += (1 - p2) * (this.ballSpeed * 0.3);
        } else {
            // Lock ball into exact target pocket angle
            const p3 = (progress - 0.88) / 0.12;
            const targetBallAngle = this.wheelAngle + (Math.PI * 2 - this.targetPocketCenterAngle);
            
            // Smoothly interpolate ball angle to target angle
            this.ballAngle = this.ballAngle + (targetBallAngle - this.ballAngle) * (p3 * 0.3);
            this.ballRadiusRatio = 0.55;
            this.ballBounceOffset = Math.sin(p3 * Math.PI * 4) * (1 - p3) * 3;
        }

        if (progress >= 1.0) {
            this.isSpinning = false;
            this.ballBounceOffset = 0;
            if (this.onSpinEndCallback) {
                this.onSpinEndCallback(this.targetNumber);
            }
        }
    }

    render() {
        this.ctx.clearRect(0, 0, this.width, this.height);

        const cx = this.centerX;
        const cy = this.centerY;
        const r = this.radius;

        this.ctx.save();
        this.ctx.translate(cx, cy);

        // 1. Mahogany Outer Rim Shadow & Gradient
        const outerGrad = this.ctx.createRadialGradient(0, 0, r * 0.8, 0, 0, r * 1.15);
        outerGrad.addColorStop(0, '#2C1609');
        outerGrad.addColorStop(0.3, '#542910');
        outerGrad.addColorStop(0.7, '#3A1B0A');
        outerGrad.addColorStop(1, '#150903');

        this.ctx.beginPath();
        this.ctx.arc(0, 0, r * 1.14, 0, Math.PI * 2);
        this.ctx.fillStyle = outerGrad;
        this.ctx.shadowColor = 'rgba(0,0,0,0.6)';
        this.ctx.shadowBlur = 15;
        this.ctx.fill();
        this.ctx.shadowBlur = 0;

        // 2. Metallic Gold Bezel Ring
        const goldGrad = this.ctx.createLinearGradient(-r, -r, r, r);
        goldGrad.addColorStop(0, '#F5D061');
        goldGrad.addColorStop(0.3, '#E6B830');
        goldGrad.addColorStop(0.5, '#FFF3A1');
        goldGrad.addColorStop(0.8, '#9E7419');
        goldGrad.addColorStop(1, '#D4AF37');

        this.ctx.beginPath();
        this.ctx.arc(0, 0, r * 0.98, 0, Math.PI * 2);
        this.ctx.arc(0, 0, r * 0.92, 0, Math.PI * 2, true);
        this.ctx.fillStyle = goldGrad;
        this.ctx.fill();

        // 3. Rotating Wheel Head
        this.ctx.save();
        this.ctx.rotate(this.wheelAngle);

        // Pocket track background
        this.ctx.beginPath();
        this.ctx.arc(0, 0, r * 0.92, 0, Math.PI * 2);
        this.ctx.fillStyle = '#111';
        this.ctx.fill();

        // 37 Pockets
        const totalPockets = this.numbers.length;
        const angleStep = (Math.PI * 2) / totalPockets;

        for (let i = 0; i < totalPockets; i++) {
            const startAngle = i * angleStep;
            const endAngle = startAngle + angleStep;
            const num = this.numbers[i];
            const color = this.getNumberColor(num);

            // Pocket Slice
            this.ctx.beginPath();
            this.ctx.moveTo(0, 0);
            this.ctx.arc(0, 0, r * 0.90, startAngle, endAngle);
            this.ctx.closePath();
            this.ctx.fillStyle = color;
            this.ctx.fill();

            // Pocket Divider Line (Brass/Silver Fret)
            this.ctx.beginPath();
            this.ctx.moveTo(Math.cos(startAngle) * r * 0.45, Math.sin(startAngle) * r * 0.45);
            this.ctx.lineTo(Math.cos(startAngle) * r * 0.91, Math.sin(startAngle) * r * 0.91);
            this.ctx.strokeStyle = '#D4AF37';
            this.ctx.lineWidth = 1.5;
            this.ctx.stroke();

            // Number Labels
            this.ctx.save();
            const midAngle = startAngle + angleStep / 2;
            this.ctx.rotate(midAngle);
            this.ctx.translate(r * 0.76, 0);
            this.ctx.rotate(Math.PI / 2);

            this.ctx.fillStyle = '#FFFFFF';
            this.ctx.font = `bold ${Math.floor(r * 0.085)}px "Outfit", "Segoe UI", sans-serif`;
            this.ctx.textAlign = 'center';
            this.ctx.textBaseline = 'middle';
            this.ctx.fillText(num.toString(), 0, 0);

            this.ctx.restore();
        }

        // Inner Metallic Cone / Turret
        const turretGrad = this.ctx.createRadialGradient(0, 0, 0, 0, 0, r * 0.45);
        turretGrad.addColorStop(0, '#FFFFFF');
        turretGrad.addColorStop(0.2, '#E6B830');
        turretGrad.addColorStop(0.6, '#7A5B0B');
        turretGrad.addColorStop(1, '#2A1D03');

        this.ctx.beginPath();
        this.ctx.arc(0, 0, r * 0.45, 0, Math.PI * 2);
        this.ctx.fillStyle = turretGrad;
        this.ctx.fill();

        // Spindle Top Handle (Monte Carlo brass diamond shape)
        this.ctx.beginPath();
        this.ctx.arc(0, 0, r * 0.18, 0, Math.PI * 2);
        this.ctx.fillStyle = goldGrad;
        this.ctx.fill();

        this.ctx.beginPath();
        this.ctx.arc(0, 0, r * 0.08, 0, Math.PI * 2);
        this.ctx.fillStyle = '#1A1005';
        this.ctx.fill();

        this.ctx.restore(); // Restore wheel rotation

        // 4. Ball Rendering
        const ballDist = r * this.ballRadiusRatio;
        const ballX = Math.cos(this.ballAngle) * ballDist;
        const ballY = Math.sin(this.ballAngle) * ballDist - (this.ballBounceOffset || 0);
        const ballR = r * 0.045;

        // Ball shadow
        this.ctx.beginPath();
        this.ctx.arc(ballX + 2, ballY + 3, ballR * 0.9, 0, Math.PI * 2);
        this.ctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
        this.ctx.fill();

        // Pearl Ivory Ball
        const ballGrad = this.ctx.createRadialGradient(
            ballX - ballR * 0.3,
            ballY - ballR * 0.3,
            ballR * 0.1,
            ballX,
            ballY,
            ballR
        );
        ballGrad.addColorStop(0, '#FFFFFF');
        ballGrad.addColorStop(0.7, '#F0EDE6');
        ballGrad.addColorStop(1, '#B5B0A3');

        this.ctx.beginPath();
        this.ctx.arc(ballX, ballY, ballR, 0, Math.PI * 2);
        this.ctx.fillStyle = ballGrad;
        this.ctx.fill();

        this.ctx.restore();
    }

    startRenderLoop() {
        const loop = (timestamp) => {
            this.update(timestamp);
            this.render();
            requestAnimationFrame(loop);
        };
        requestAnimationFrame(loop);
    }
}

window.RouletteWheel = RouletteWheel;
