document.addEventListener('alpine:init', () => {
    Alpine.data('beastApp', () => ({
        currentFrame: 0,
        totalFrames: 300,
        fps: 60,
        playing: false,
        timelineZoom: 10,
        timelineScroll: 0,
        selectedObjectId: 1,
        activeSideTab: 'hierarchy',
        
        // Panel Visibility
        sidebarOpen: true,
        propertiesOpen: true,
        timelineOpen: true,

        // Viewport State
        viewport: {
            x: 0,
            y: 0,
            scale: 0.35,
            mouseX: 0,
            mouseY: 0,
            mouseX_screen: 0,
            mouseY_screen: 0,
            copyCoords: false,
            isOver: false
        },

        objects: [
            { 
                id: 1, name: 'Main Rectangle', type: 'rect',
                x: 960, y: 540, width: 400, height: 400, 
                fill: '#33a6ff', rotation: 0, opacity: 1,
                keyframes: {
                    x: [ { f: 0, v: 500 }, { f: 60, v: 1400 }, { f: 120, v: 960 } ],
                    rotation: [ { f: 0, v: 0 }, { f: 120, v: 360 } ]
                }
            },
            { 
                id: 2, name: 'Accent Circle', type: 'circle',
                x: 960, y: 540, radius: 200, 
                fill: '#ff4b4b', opacity: 0.8,
                keyframes: {
                    y: [ { f: 0, v: 200 }, { f: 100, v: 800 } ],
                    opacity: [ { f: 0, v: 0 }, { f: 30, v: 1 }, { f: 200, v: 0 } ]
                }
            }
        ],

        init() {
            this.mainCanvas = document.getElementById('beast-canvas');
            this.mainCtx = this.mainCanvas.getContext('2d');
            this.timelineCanvas = document.getElementById('timeline-canvas');
            this.timelineCtx = this.timelineCanvas.getContext('2d');
            this.timelineContainer = document.getElementById('timeline-canvas-container');

            this.initUI();
            this.setupResizers();
            this.resizeTimeline();
            this.recenterView(); // Ensure centered on start
            window.addEventListener('resize', () => this.resizeTimeline());

            // Animation Loop
            const loop = () => {
                if (this.playing) {
                    this.currentFrame = (this.currentFrame + 1) % this.totalFrames;
                }
                this.render();
                requestAnimationFrame(loop);
            };
            loop();

            this.setupTimelineInteraction();
            this.setupViewportInteraction();
        },

        togglePlayback() {
            this.playing = !this.playing;
        },

        initUI() {
            this.refreshSidePane();
            this.refreshProperties();
        },

        setSideTab(tab) {
            if (this.activeSideTab === tab && this.sidebarOpen) {
                this.sidebarOpen = false;
            } else {
                this.activeSideTab = tab;
                this.sidebarOpen = true;
                this.refreshSidePane();
            }
        },

        refreshSidePane() {
            const container = document.getElementById('left-sidebar');
            const header = document.querySelector('.side-pane .pane-header span');
            if (!container) return;
            container.innerHTML = '';
            
            if (this.activeSideTab === 'hierarchy') {
                if (header) header.innerText = 'Hierarchy';
                this.objects.forEach(obj => {
                    BeastUI.createTreeItem(
                        container, 
                        obj.name, 
                        obj.type, 
                        this.selectedObjectId === obj.id,
                        () => {
                            this.selectedObjectId = obj.id;
                            this.refreshSidePane();
                            this.refreshProperties();
                        },
                        (isVisible) => {
                            obj.visible = isVisible;
                        },
                        obj.visible !== false
                    );
                });
            } else if (this.activeSideTab === 'settings') {
                if (header) header.innerText = 'Video Settings';
                
                const general = BeastUI.createFolder(container, 'General');
                BeastUI.addColor(general, 'Background', '#000000', v => {});
                BeastUI.addSelect(general, 'Resolution', [
                    {label: '1920 x 1080 (16:9)', value: '1920x1080'},
                    {label: '1080 x 1920 (9:16)', value: '1080x1920'},
                    {label: '1080 x 1080 (1:1)', value: '1080x1080'}
                ], '1920x1080', v => {});
                BeastUI.addSlider(general, 'Duration', this.totalFrames, 30, 3600, 1, v => this.totalFrames = v);
                BeastUI.addSlider(general, 'Frame Rate', this.fps, 12, 120, 1, v => this.fps = v);

                const preview = BeastUI.createFolder(container, 'Preview');
                BeastUI.addSlider(preview, 'Zoom', Math.round(this.viewport.scale * 100), 10, 200, 1, v => this.viewport.scale = v/100);
                BeastUI.addBoolean(preview, 'Grid', true, v => {});
                BeastUI.addBoolean(preview, 'Safe Areas', false, v => {});

                const rendering = BeastUI.createFolder(container, 'Rendering');
                BeastUI.addSlider(rendering, 'Quality', 80, 1, 100, 1, v => {});
                BeastUI.addSelect(rendering, 'Export Format', [
                    {label: 'MP4 (WebCodecs)', value: 'mp4'},
                    {label: 'PNG Sequence', value: 'png'},
                    {label: 'GIF', value: 'gif'}
                ], 'mp4', v => {});

                const performance = BeastUI.createFolder(container, 'Performance');
                BeastUI.addBoolean(performance, 'Use GPU', true, v => {});
                BeastUI.addBoolean(performance, 'Cache Frames', true, v => {});

                BeastUI.addButton(container, 'Render', () => {
                    alert('Rendering started...');
                });
            }
        },

        refreshProperties() {
            const container = document.getElementById('right-sidebar');
            if (!container) return;
            container.innerHTML = '';
            const obj = this.objects.find(o => o.id === this.selectedObjectId);
            if (!obj) return;

            const transform = BeastUI.createFolder(container, 'Transform');
            BeastUI.addSlider(transform, 'Position X', obj.x, 0, 1920, 1, v => obj.x = v);
            BeastUI.addSlider(transform, 'Position Y', obj.y, 0, 1080, 1, v => obj.y = v);
            if (obj.rotation !== undefined) BeastUI.addSlider(transform, 'Rotation', obj.rotation, 0, 360, 1, v => obj.rotation = v);

            const appearance = BeastUI.createFolder(container, 'Appearance');
            BeastUI.addColor(appearance, 'Fill Color', obj.fill, v => obj.fill = v);
            BeastUI.addSlider(appearance, 'Opacity', obj.opacity, 0, 1, 0.01, v => obj.opacity = v);
        },

        setZoom(val) {
            this.viewport.scale = val;
        },

        recenterView() {
            this.viewport.x = 0;
            this.viewport.y = 0;
            this.viewport.scale = 0.35;
        },

        zoomViewport(factor) {
            this.viewport.scale = Math.max(0.1, Math.min(5, this.viewport.scale * factor));
        },

        zoomTimeline(factor) {
            const minZoom = (this.timelineCanvas.width - 40) / this.totalFrames;
            this.timelineZoom = Math.max(minZoom, Math.min(200, this.timelineZoom * factor));
        },

        fitTimeline() {
            this.timelineZoom = (this.timelineCanvas.width - 40) / this.totalFrames;
            this.timelineScroll = -20;
        },

        copyCoordinates() {
            if (!this.viewport.copyCoords) return;
            const coords = `${Math.round(this.viewport.mouseX)}, ${Math.round(this.viewport.mouseY)}`;
            navigator.clipboard.writeText(coords);
            
            // Visual feedback
            const toast = document.createElement('div');
            toast.innerText = `Copied: ${coords}`;
            toast.style.cssText = 'position:fixed; bottom:50px; left:50%; transform:translateX(-50%); background:var(--theme); color:white; padding:8px 16px; border-radius:4px; font-size:12px; z-index:1000; animation: fadeOut 2s forwards;';
            document.body.appendChild(toast);
            setTimeout(() => toast.remove(), 2000);
        },

        setupViewportInteraction() {
            let isPanning = false;
            let lastX = 0;
            let lastY = 0;

            const container = document.querySelector('.main-viewport');

            container.onmousedown = (e) => {
                if (e.shiftKey) {
                    isPanning = true;
                    lastX = e.clientX;
                    lastY = e.clientY;
                    container.style.cursor = 'grabbing';
                } else if (this.viewport.copyCoords) {
                    this.copyCoordinates();
                }
            };

            window.onmousemove = (e) => {
                // Update mouse coords in canvas space
                const rect = this.mainCanvas.getBoundingClientRect();
                
                // Screen space for floating label
                this.viewport.mouseX_screen = e.clientX;
                this.viewport.mouseY_screen = e.clientY;

                // Position relative to canvas center
                const localX = (e.clientX - rect.left - rect.width / 2) / this.viewport.scale;
                const localY = (e.clientY - rect.top - rect.height / 2) / this.viewport.scale;
                
                this.viewport.mouseX = localX;
                this.viewport.mouseY = localY;

                if (isPanning) {
                    const dx = e.clientX - lastX;
                    const dy = e.clientY - lastY;
                    this.viewport.x += dx;
                    this.viewport.y += dy;
                    lastX = e.clientX;
                    lastY = e.clientY;
                }
            };

            window.onmouseup = () => {
                isPanning = false;
                container.style.cursor = 'default';
            };

            container.onwheel = (e) => {
                if (e.shiftKey) {
                    e.preventDefault();
                    const zoomFactor = e.deltaY > 0 ? 0.9 : 1.1;
                    this.viewport.scale = Math.max(0.1, Math.min(5, this.viewport.scale * zoomFactor));
                }
            };
        },

        // --- Animation Logic ---
        interpolate(keyframes, frame) {
            if (!keyframes || keyframes.length === 0) return null;
            keyframes.sort((a, b) => a.f - b.f);
            if (frame <= keyframes[0].f) return keyframes[0].v;
            if (frame >= keyframes[keyframes.length - 1].f) return keyframes[keyframes.length - 1].v;
            for (let i = 0; i < keyframes.length - 1; i++) {
                const k1 = keyframes[i];
                const k2 = keyframes[i+1];
                if (frame >= k1.f && frame <= k2.f) {
                    const t = (frame - k1.f) / (k2.f - k1.f);
                    return k1.v + (k2.v - k1.v) * t;
                }
            }
            return null;
        },

        render() {
            this.renderMain();
            this.renderTimeline();
        },

        renderMain() {
            if (!this.mainCtx) return;
            const ctx = this.mainCtx;
            ctx.clearRect(0, 0, this.mainCanvas.width, this.mainCanvas.height);
            ctx.fillStyle = '#0a0a0a';
            ctx.fillRect(0, 0, this.mainCanvas.width, this.mainCanvas.height);

            this.objects.forEach(obj => {
                if (obj.visible === false) return;
                ctx.save();
                const x = this.interpolate(obj.keyframes?.x, this.currentFrame) ?? obj.x;
                const y = this.interpolate(obj.keyframes?.y, this.currentFrame) ?? obj.y;
                const rot = this.interpolate(obj.keyframes?.rotation, this.currentFrame) ?? obj.rotation ?? 0;
                const opacity = this.interpolate(obj.keyframes?.opacity, this.currentFrame) ?? obj.opacity ?? 1;

                ctx.globalAlpha = opacity;
                ctx.translate(x, y);
                ctx.rotate(rot * Math.PI / 180);
                ctx.fillStyle = obj.fill;

                if (obj.type === 'rect') {
                    ctx.fillRect(-obj.width/2, -obj.height/2, obj.width, obj.height);
                } else if (obj.type === 'circle') {
                    ctx.beginPath();
                    ctx.arc(0, 0, obj.radius, 0, Math.PI * 2);
                    ctx.fill();
                }
                ctx.restore();
            });
        },

        renderTimeline() {
            if (!this.timelineCtx) return;
            const ctx = this.timelineCtx;
            const w = this.timelineCanvas.width;
            const h = this.timelineCanvas.height;
            const zoom = this.timelineZoom;
            const scroll = this.timelineScroll;

            ctx.fillStyle = '#141414';
            ctx.fillRect(0, 0, w, h);

            // --- Adaptive Step Calculation ---
            // We want numbers to be spaced at least ~60px apart for readability
            const minSpacing = 60;
            const framesPerStep = Math.max(1, Math.ceil(minSpacing / zoom));
            
            // "Nice" step values: 1, 2, 5, 10, 20, 50, 100, 200, 500
            const possibleSteps = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000];
            const step = possibleSteps.find(s => s >= framesPerStep) || 1000;
            const minorStep = step / 5;

            // Draw Grid Lines (Pro style)
            ctx.strokeStyle = '#222';
            ctx.lineWidth = 1;
            
            // Start at the first visible multiple of step
            const startFrame = Math.floor(scroll / zoom / step) * step;

            for (let f = startFrame; f <= this.totalFrames; f += minorStep) {
                const x = f * zoom - scroll;
                if (x > w) break;
                if (x < 0) continue;

                if (f % step === 0) {
                    ctx.beginPath();
                    ctx.moveTo(x, 0);
                    ctx.lineTo(x, h);
                    ctx.stroke();
                }
            }

            // Draw Ruler (top bar)
            ctx.fillStyle = '#1a1a1a';
            ctx.fillRect(0, 0, w, 24);
            ctx.strokeStyle = '#333';
            ctx.beginPath(); ctx.moveTo(0, 24); ctx.lineTo(w, 24); ctx.stroke();

            ctx.fillStyle = '#666';
            ctx.font = '10px monospace';
            ctx.textAlign = 'center';

            for (let f = startFrame; f <= this.totalFrames; f += minorStep) {
                const x = f * zoom - scroll;
                if (x > w) break;
                if (x < 0) continue;

                if (f % step === 0) {
                    ctx.strokeStyle = '#444';
                    ctx.beginPath(); ctx.moveTo(x, 12); ctx.lineTo(x, 24); ctx.stroke();
                    ctx.fillText(f, x, 10);
                } else {
                    ctx.strokeStyle = '#333';
                    ctx.beginPath(); ctx.moveTo(x, 18); ctx.lineTo(x, 24); ctx.stroke();
                }
            }

            const obj = this.objects.find(o => o.id === this.selectedObjectId);
            if (obj && obj.keyframes) {
                ctx.fillStyle = varColor('--theme');
                Object.values(obj.keyframes).forEach(track => {
                    track.forEach(kf => {
                        const kx = kf.f * zoom - scroll;
                        if (kx >= 0 && kx <= w) {
                            this.drawDiamond(ctx, kx, 40, 5);
                        }
                    });
                });
            }

            const px = this.currentFrame * zoom - scroll;
            if (px >= 0 && px <= w) {
                ctx.strokeStyle = varColor('--theme');
                ctx.lineWidth = 2;
                ctx.beginPath();
                ctx.moveTo(px, 0);
                ctx.lineTo(px, h);
                ctx.stroke();
                ctx.fillStyle = varColor('--theme');
                ctx.beginPath();
                ctx.moveTo(px - 6, 0);
                ctx.lineTo(px + 6, 0);
                ctx.lineTo(px + 6, 12);
                ctx.lineTo(px, 18);
                ctx.lineTo(px - 6, 12);
                ctx.fill();
            }
        },

        drawDiamond(ctx, x, y, size) {
            ctx.beginPath();
            ctx.moveTo(x, y - size);
            ctx.lineTo(x + size, y);
            ctx.lineTo(x, y + size);
            ctx.lineTo(x - size, y);
            ctx.closePath();
            ctx.fill();
        },

        resizeTimeline() {
            if (!this.timelineContainer) return;
            this.timelineCanvas.width = this.timelineContainer.clientWidth;
            this.timelineCanvas.height = this.timelineContainer.clientHeight;
        },

        setupTimelineInteraction() {
            let isDragging = false;
            let isPanning = false;
            let lastMouseX = 0;

            const onMove = (e) => {
                if (isDragging) {
                    this.updateFrameFromMouse(e);
                } else if (isPanning) {
                    const dx = e.clientX - lastMouseX;
                    this.timelineScroll -= dx;
                    this.timelineScroll = Math.max(-20, this.timelineScroll);
                    lastMouseX = e.clientX;
                }
            };

            const onUp = () => {
                isDragging = false;
                isPanning = false;
                window.removeEventListener('mousemove', onMove);
                window.removeEventListener('mouseup', onUp);
            };

            this.timelineCanvas.onmousedown = (e) => {
                const rect = this.timelineCanvas.getBoundingClientRect();
                const y = e.clientY - rect.top;
                
                if (e.button === 1 || (e.button === 0 && e.altKey)) {
                    isPanning = true;
                    lastMouseX = e.clientX;
                } else if (y < 24) {
                    isDragging = true;
                    this.updateFrameFromMouse(e);
                }

                if (isDragging || isPanning) {
                    window.addEventListener('mousemove', onMove);
                    window.addEventListener('mouseup', onUp);
                }
            };

            this.timelineCanvas.onwheel = (e) => {
                e.preventDefault();
                const rect = this.timelineCanvas.getBoundingClientRect();
                const mouseX = e.clientX - rect.left;
                const frameAtMouse = (mouseX + this.timelineScroll) / this.timelineZoom;
                
                // Allow zooming in much more (up to 200px per frame) and out more (down to fit)
                const zoomFactor = e.deltaY > 0 ? 0.8 : 1.2;
                const minZoom = (this.timelineCanvas.width - 40) / this.totalFrames;
                this.timelineZoom = Math.max(minZoom, Math.min(200, this.timelineZoom * zoomFactor));
                
                this.timelineScroll = frameAtMouse * this.timelineZoom - mouseX;
                this.timelineScroll = Math.max(-20, this.timelineScroll);
            };
        },

        updateFrameFromMouse(e) {
            const rect = this.timelineCanvas.getBoundingClientRect();
            const x = e.clientX - rect.left;
            this.currentFrame = Math.round((x + this.timelineScroll) / this.timelineZoom);
            this.currentFrame = Math.max(0, Math.min(this.totalFrames, this.currentFrame));
        },

        setupResizers() {
            const root = document.documentElement;
            this.createResizer(document.getElementById('resizer-sidebar'), 'v', (dx) => {
                const initialWidth = parseInt(getComputedStyle(root).getPropertyValue('--sidebar-width'));
                const newWidth = Math.max(100, Math.min(600, initialWidth + dx));
                root.style.setProperty('--sidebar-width', `${newWidth}px`);
                this.resizeTimeline();
            });
            this.createResizer(document.getElementById('resizer-properties'), 'v', (dx) => {
                const initialWidth = parseInt(getComputedStyle(root).getPropertyValue('--properties-width'));
                const newWidth = Math.max(150, Math.min(600, initialWidth - dx));
                root.style.setProperty('--properties-width', `${newWidth}px`);
                this.resizeTimeline();
            });
            this.createResizer(document.getElementById('resizer-timeline'), 'h', (dy) => {
                const initialHeight = parseInt(getComputedStyle(root).getPropertyValue('--timeline-height'));
                const newHeight = Math.max(50, Math.min(600, initialHeight - dy));
                root.style.setProperty('--timeline-height', `${newHeight}px`);
                this.resizeTimeline();
            });
        },

        createResizer(resizer, type, onResize) {
            if (!resizer) return;
            resizer.onmousedown = (e) => {
                e.preventDefault();
                let lastX = e.clientX;
                let lastY = e.clientY;
                const onMove = (mE) => {
                    const dx = mE.clientX - lastX;
                    const dy = mE.clientY - lastY;
                    onResize(type === 'v' ? dx : dy);
                    lastX = mE.clientX;
                    lastY = mE.clientY;
                };
                window.addEventListener('mousemove', onMove);
                window.addEventListener('mouseup', () => {
                    window.removeEventListener('mousemove', onMove);
                }, { once: true });
            };
        }
    }));
});

function varColor(name) {
    return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}
