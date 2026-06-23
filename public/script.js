// --- Easings Map for Animation Interpolation ---
const easings = {
    linear: t => t,
    easeInOutCubic: t => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2,
    easeInQuad: t => t * t,
    easeOutQuad: t => t * (2 - t),
    easeInOutQuad: t => t < 0.5 ? 2 * t * t : -1 + (4 - 2 * t) * t,
    easeInCubic: t => t * t * t,
    easeOutCubic: t => (--t) * t * t + 1,
    easeInExpo: t => t === 0 ? 0 : Math.pow(2, 10 * (t - 1)),
    easeOutExpo: t => t === 1 ? 1 : 1 - Math.pow(2, -10 * t),
    easeInOutExpo: t => {
        if (t === 0) return 0;
        if (t === 1) return 1;
        if ((t /= 0.5) < 1) return 0.5 * Math.pow(2, 10 * (t - 1));
        return 0.5 * (-Math.pow(2, -10 * --t) + 2);
    }
};

function getEasing(easeInput) {
    if (typeof easeInput === 'function') return easeInput;
    return easings[easeInput] || easings.easeInOutCubic;
}

// Color interpolation helper
function lerpColor(a, b, amount) {
    const ah = a.replace('#', ''), bh = b.replace('#', '');
    const ar = parseInt(ah.substring(0, 2), 16), ag = parseInt(ah.substring(2, 4), 16), ab = parseInt(ah.substring(4, 6), 16);
    const br = parseInt(bh.substring(0, 2), 16), bg = parseInt(bh.substring(2, 4), 16), bb = parseInt(bh.substring(4, 6), 16);
    const rr = Math.round(ar + (br - ar) * amount);
    const rg = Math.round(ag + (bg - ag) * amount);
    const rb = Math.round(ab + (bb - ab) * amount);
    return `#${rr.toString(16).padStart(2, '0')}${rg.toString(16).padStart(2, '0')}${rb.toString(16).padStart(2, '0')}`;
}

// --- Manim-style Core Engine ---
class Scene {
    constructor() {
        this.children = [];
    }

    add(node) {
        if (!(node instanceof Node)) {
            throw new TypeError("Scene.add: Argument must be an instance of Node.");
        }
        this.children.push(node);
        return this;
    }

    getAllChildren() {
        return this.children;
    }

    evaluate(t) {
        this.children.forEach(child => child.evaluate(t));
    }
}

class Project {
    constructor() {
        this.scenes = [];
    }

    add(scene) {
        if (!(scene instanceof Scene)) {
            throw new TypeError("Project.add: Argument must be an instance of Scene.");
        }
        this.scenes.push(scene);
        return this;
    }

    getAllChildren() {
        let all = [];
        this.scenes.forEach(scene => {
            all = all.concat(scene.children);
        });
        return all;
    }

    evaluate(t) {
        let accumulatedTime = 0;
        let currentSceneEvaluated = false;

        for (const scene of this.scenes) {
            let sceneDuration = 5.0; // default duration minimum
            scene.children.forEach(child => {
                child.animations.forEach(anim => {
                    if (anim.endTime > sceneDuration) {
                        sceneDuration = anim.endTime;
                    }
                });
            });

            if (t >= accumulatedTime && t <= accumulatedTime + sceneDuration) {
                scene.evaluate(t - accumulatedTime);
                scene.children.forEach(child => child.visible = true);
                currentSceneEvaluated = true;
            } else {
                scene.children.forEach(child => child.visible = false);
            }

            accumulatedTime += sceneDuration;
        }

        if (!currentSceneEvaluated && this.scenes.length > 0) {
            const lastScene = this.scenes[this.scenes.length - 1];
            let lastSceneDuration = 5.0;
            lastScene.children.forEach(child => {
                child.animations.forEach(anim => {
                    if (anim.endTime > lastSceneDuration) {
                        lastSceneDuration = anim.endTime;
                    }
                });
            });
            lastScene.evaluate(lastSceneDuration);
            lastScene.children.forEach(child => child.visible = true);
        }
    }
}

class Node {
    constructor(props = {}) {
        this.id = props.id || Date.now() + Math.random();
        this.name = props.name || this.constructor.name;
        this.type = 'rect';
        
        this.initialValues = {
            x: props.x !== undefined ? props.x : 0,
            y: props.y !== undefined ? props.y : 0,
            scale: props.scale !== undefined ? props.scale : 1.0,
            rotation: props.rotation !== undefined ? props.rotation : 0,
            opacity: props.opacity !== undefined ? props.opacity : 1.0,
            width: props.width !== undefined ? props.width : 100,
            height: props.height !== undefined ? props.height : 100,
            fill: props.fill !== undefined ? props.fill : '#33a6ff',
            visible: props.visible !== undefined ? props.visible : true,
            shadowColor: props.shadowColor !== undefined ? props.shadowColor : '#000000',
            shadowBlur: props.shadowBlur !== undefined ? props.shadowBlur : 0
        };

        // Live properties
        this.x = this.initialValues.x;
        this.y = this.initialValues.y;
        this.scale = this.initialValues.scale;
        this.rotation = this.initialValues.rotation;
        this.opacity = this.initialValues.opacity;
        this.width = this.initialValues.width;
        this.height = this.initialValues.height;
        this.fill = this.initialValues.fill;
        this.visible = this.initialValues.visible;
        this.shadowColor = this.initialValues.shadowColor;
        this.shadowBlur = this.initialValues.shadowBlur;

        this.scheduledValues = Object.assign({}, this.initialValues);
        this.animations = [];
        this.cursor = 0; // Cumulative playhead time (seconds)
    }

    animate(properties, options = {}) {
        const duration = options.duration !== undefined ? options.duration : 1.0;
        const delay = options.delay !== undefined ? options.delay : 0.0;
        
        const startTime = this.cursor + delay;
        const endTime = startTime + duration;
        const easing = options.easing || 'easeInOutCubic';

        for (const [propName, targetValue] of Object.entries(properties)) {
            if (this.scheduledValues[propName] === undefined) {
                this.scheduledValues[propName] = targetValue;
                this.initialValues[propName] = targetValue;
                this[propName] = targetValue;
            }

            const fromValue = this.scheduledValues[propName];
            const toValue = targetValue;

            this.animations.push({
                property: propName,
                from: fromValue,
                to: toValue,
                startTime: startTime,
                duration: duration,
                endTime: endTime,
                easing: easing
            });

            this.scheduledValues[propName] = toValue;
        }

        this.cursor = endTime;
        return this;
    }

    fadeIn(duration = 1.0, options = {}) {
        return this.animate({ opacity: 1.0 }, Object.assign({ duration }, options));
    }

    fadeOut(duration = 1.0, options = {}) {
        return this.animate({ opacity: 0.0 }, Object.assign({ duration }, options));
    }

    moveTo(x, y, duration = 1.0, options = {}) {
        return this.animate({ x, y }, Object.assign({ duration }, options));
    }

    scaleTo(targetScale, duration = 1.0, options = {}) {
        return this.animate({ scale: targetScale }, Object.assign({ duration }, options));
    }

    rotateTo(angleInDegrees, duration = 1.0, options = {}) {
        return this.animate({ rotation: angleInDegrees }, Object.assign({ duration }, options));
    }

    colorTo(colorHex, duration = 1.0, options = {}) {
        return this.animate({ fill: colorHex }, Object.assign({ duration }, options));
    }

    evaluate(t) {
        // Reset to base initial values
        for (const [propName, initVal] of Object.entries(this.initialValues)) {
            this[propName] = initVal;
        }

        // Group by property
        const propAnims = {};
        for (const anim of this.animations) {
            if (!propAnims[anim.property]) {
                propAnims[anim.property] = [];
            }
            propAnims[anim.property].push(anim);
        }

        // Apply interpolation
        for (const [propName, anims] of Object.entries(propAnims)) {
            anims.sort((a, b) => a.startTime - b.startTime);

            let activeAnim = null;
            let lastCompletedAnim = null;

            for (const anim of anims) {
                if (t >= anim.startTime && t <= anim.endTime) {
                    activeAnim = anim;
                    break;
                } else if (t > anim.endTime) {
                    if (!lastCompletedAnim || anim.endTime > lastCompletedAnim.endTime) {
                        lastCompletedAnim = anim;
                    }
                }
            }

            if (activeAnim) {
                const duration = activeAnim.duration;
                const elapsed = t - activeAnim.startTime;
                const ratio = duration > 0 ? elapsed / duration : 1.0;
                const easedRatio = getEasing(activeAnim.easing)(ratio);

                if (typeof activeAnim.from === 'string' && activeAnim.from.startsWith('#')) {
                    this[propName] = lerpColor(activeAnim.from, activeAnim.to, easedRatio);
                } else {
                    this[propName] = activeAnim.from + (activeAnim.to - activeAnim.from) * easedRatio;
                }
            } else if (lastCompletedAnim) {
                this[propName] = lastCompletedAnim.to;
            }
        }
    }
}

class Circle extends Node {
    constructor(props = {}) {
        super(props);
        this.type = 'circle';
        this.initialValues.radius = props.radius !== undefined ? props.radius : (props.width !== undefined ? props.width / 2 : 50);
        this.radius = this.initialValues.radius;
        this.scheduledValues.radius = this.initialValues.radius;
    }

    radiusTo(targetRadius, duration = 1.0, options = {}) {
        return this.animate({ radius: targetRadius }, Object.assign({ duration }, options));
    }
}

class Rect extends Node {
    constructor(props = {}) {
        super(props);
        this.type = 'rect';
    }
}

class Line extends Node {
    constructor(props = {}) {
        super(props);
        this.type = 'line';
        this.initialValues.x1 = props.x1 !== undefined ? props.x1 : -100;
        this.initialValues.y1 = props.y1 !== undefined ? props.y1 : 0;
        this.initialValues.x2 = props.x2 !== undefined ? props.x2 : 100;
        this.initialValues.y2 = props.y2 !== undefined ? props.y2 : 0;
        this.initialValues.thickness = props.thickness !== undefined ? props.thickness : 4;

        this.x1 = this.initialValues.x1;
        this.y1 = this.initialValues.y1;
        this.x2 = this.initialValues.x2;
        this.y2 = this.initialValues.y2;
        this.thickness = this.initialValues.thickness;

        this.scheduledValues.x1 = this.initialValues.x1;
        this.scheduledValues.y1 = this.initialValues.y1;
        this.scheduledValues.x2 = this.initialValues.x2;
        this.scheduledValues.y2 = this.initialValues.y2;
        this.scheduledValues.thickness = this.initialValues.thickness;
    }

    moveEndpoints(x1, y1, x2, y2, duration = 1.0, options = {}) {
        return this.animate({ x1, y1, x2, y2 }, Object.assign({ duration }, options));
    }
}

class Text extends Node {
    constructor(props = {}) {
        super(props);
        this.type = 'text';
        this.initialValues.text = props.text !== undefined ? props.text : '';
        this.initialValues.size = props.size !== undefined ? props.size : 32;
        this.initialValues.font = props.font !== undefined ? props.font : 'Roboto';

        this.text = this.initialValues.text;
        this.size = this.initialValues.size;
        this.font = this.initialValues.font;

        this.scheduledValues.text = this.initialValues.text;
        this.scheduledValues.size = this.initialValues.size;
        this.scheduledValues.font = this.initialValues.font;
    }

    sizeTo(targetSize, duration = 1.0, options = {}) {
        return this.animate({ size: targetSize }, Object.assign({ duration }, options));
    }
}

class ShaderNode extends Node {
    constructor(props = {}) {
        super(props);
        this.type = 'shader';
        this.fragmentShader = props.fragmentShader || `precision mediump float;
uniform float u_time;
uniform vec2 u_resolution;
varying vec2 v_texCoord;
void main() {
    gl_FragColor = vec4(v_texCoord.x, v_texCoord.y, sin(u_time), 1.0);
}`;
        this._needsRecompile = true;
    }
}

class Braille extends Node {
    constructor(props = {}) {
        super(props);
        this.type = 'braille';
        this.raisedDots = props.raisedDots || [];
        this.rowGap = props.rowGap || 30;
        this.colGap = props.colGap || 15;
        this.text = props.text || '';
        this.textVisibility = props.textVisibility !== undefined ? props.textVisibility : false;
        this.highlightDots = [];
        this.highlightProgress = 0.0;

        // Register values to initial/scheduled state
        this.initialValues.raisedDots = [...this.raisedDots];
        this.initialValues.rowGap = this.rowGap;
        this.initialValues.colGap = this.colGap;
        this.initialValues.text = this.text;
        this.initialValues.textVisibility = this.textVisibility;
        this.initialValues.highlightDots = [...this.highlightDots];
        this.initialValues.highlightProgress = this.highlightProgress;

        this.scheduledValues.raisedDots = [...this.raisedDots];
        this.scheduledValues.rowGap = this.rowGap;
        this.scheduledValues.colGap = this.colGap;
        this.scheduledValues.text = this.text;
        this.scheduledValues.textVisibility = this.textVisibility;
        this.scheduledValues.highlightDots = [...this.highlightDots];
        this.scheduledValues.highlightProgress = this.highlightProgress;
    }

    showText(duration = 1.0, options = {}) {
        return this.animate({ textVisibility: true }, Object.assign({ duration }, options));
    }

    highLight(dots, duration = 1.0, options = {}) {
        this.highlightDots = dots;
        this.scheduledValues.highlightDots = [...dots];
        return this.animate({ highlightProgress: 1.0 }, Object.assign({ duration }, options));
    }

    unHighLight(duration = 1.0, options = {}) {
        return this.animate({ highlightProgress: 0.0 }, Object.assign({ duration }, options));
    }
}

class GMRect extends Rect {
    constructor(props = {}) {
        super(props);
        this.type = 'gm-rect';
        this.translucency = props.translucency !== undefined ? props.translucency : 0.9;
        this.blurstrength = props.blurstrength !== undefined ? props.blurstrength : 30;
        this.darkness = props.darkness !== undefined ? props.darkness : 0.0;
        this.borderModifier = props.borderModifier !== undefined ? props.borderModifier : 0.0;
        this.removeShadow = props.removeShadow !== undefined ? props.removeShadow : 1.0;

        this.initialValues.translucency = this.translucency;
        this.initialValues.blurstrength = this.blurstrength;
        this.initialValues.darkness = this.darkness;
        this.initialValues.borderModifier = this.borderModifier;
        this.initialValues.removeShadow = this.removeShadow;

        this.scheduledValues.translucency = this.translucency;
        this.scheduledValues.blurstrength = this.blurstrength;
        this.scheduledValues.darkness = this.darkness;
        this.scheduledValues.borderModifier = this.borderModifier;
        this.scheduledValues.removeShadow = this.removeShadow;
    }

    blurTo(targetStrength, duration = 1.0, options = {}) {
        return this.animate({ blurstrength: targetStrength }, Object.assign({ duration }, options));
    }
}

class SoundVisualizer extends Node {
    constructor(props = {}) {
        super(props);
        this.type = 'sound-visualizer';
        this.width = props.width !== undefined ? props.width : 800;
        this.height = props.height !== undefined ? props.height : 200;
        this.points = props.points !== undefined ? props.points : 60;
        this.noise = props.noise !== undefined ? props.noise : 0.0;
        this.stroke = props.stroke !== undefined ? props.stroke : '#ffffff';
        this.lineWidth = props.lineWidth !== undefined ? props.lineWidth : 4;

        this.initialValues.points = this.points;
        this.initialValues.noise = this.noise;
        this.initialValues.stroke = this.stroke;
        this.initialValues.lineWidth = this.lineWidth;

        this.scheduledValues.points = this.points;
        this.scheduledValues.noise = this.noise;
        this.scheduledValues.stroke = this.stroke;
        this.scheduledValues.lineWidth = this.lineWidth;
    }

    run(duration = 2.0) {
        this.animate({ noise: 6.0 }, { duration: duration * 0.8 });
        this.animate({ noise: 0.0 }, { duration: duration * 0.2 });
        return this;
    }
}

class Torch extends Node {
    constructor(props = {}) {
        super(props);
        this.type = 'torch';
        this.isOn = props.isOn !== undefined ? props.isOn : false;
        this.beamSize = props.beamSize !== undefined ? props.beamSize : 900;
        this.buttonY = this.isOn ? -28 : -35;
        this.beamOpacity = this.isOn ? 1.0 : 0.0;

        this.initialValues.isOn = this.isOn;
        this.initialValues.beamSize = this.beamSize;
        this.initialValues.buttonY = this.buttonY;
        this.initialValues.beamOpacity = this.beamOpacity;

        this.scheduledValues.isOn = this.isOn;
        this.scheduledValues.beamSize = this.beamSize;
        this.scheduledValues.buttonY = this.buttonY;
        this.scheduledValues.beamOpacity = this.beamOpacity;
    }

    on(duration = 0.2, options = {}) {
        this.isOn = true;
        this.scheduledValues.isOn = true;
        return this.animate({ beamOpacity: 1.0, buttonY: -28 }, Object.assign({ duration }, options));
    }

    off(duration = 0.2, options = {}) {
        this.isOn = false;
        this.scheduledValues.isOn = false;
        return this.animate({ beamOpacity: 0.0, buttonY: -35 }, Object.assign({ duration }, options));
    }

    toggle(duration = 0.2, options = {}) {
        if (this.isOn) {
            return this.off(duration, options);
        } else {
            return this.on(duration, options);
        }
    }

    *blink(times = 4, interval = 0.08) {
        for (let i = 0; i < times; i++) {
            const nextOn = i % 2 === 0;
            this.animate({
                beamOpacity: nextOn ? 1.0 : 0.0,
                buttonY: nextOn ? -28 : -35
            }, { duration: interval, easing: 'linear' });
        }
        return this;
    }

    beam(size, duration = 0.5, options = {}) {
        return this.animate({ beamSize: size }, Object.assign({ duration }, options));
    }
}

class SmartSVG extends Node {
    constructor(props = {}) {
        super(props);
        this.type = 'smart-svg';
        this.svg = props.svg !== undefined ? props.svg : '';
        this.strokeProgress = props.strokeProgress !== undefined ? props.strokeProgress : 0.0;
        this.fillProgress = props.fillProgress !== undefined ? props.fillProgress : 0.0;
        this.lineWidth = props.lineWidth !== undefined ? props.lineWidth : 8;

        this.initialValues.svg = this.svg;
        this.initialValues.strokeProgress = this.strokeProgress;
        this.initialValues.fillProgress = this.fillProgress;
        this.initialValues.lineWidth = this.lineWidth;

        this.scheduledValues.svg = this.svg;
        this.scheduledValues.strokeProgress = this.strokeProgress;
        this.scheduledValues.fillProgress = this.fillProgress;
        this.scheduledValues.lineWidth = this.lineWidth;
    }

    reveal(strokeDuration = 1.0, fillDuration = 0.5, options = {}) {
        this.animate({ strokeProgress: 1.0 }, Object.assign({ duration: strokeDuration }, options));
        this.animate({ fillProgress: 1.0 }, Object.assign({ duration: fillDuration }, options));
        return this;
    }

    hide(strokeDuration = 0.8, fillDuration = 0.3, options = {}) {
        this.animate({ fillProgress: 0.0 }, Object.assign({ duration: fillDuration }, options));
        this.animate({ strokeProgress: 0.0 }, Object.assign({ duration: strokeDuration }, options));
        return this;
    }
}

class ImgNode extends Node {
    constructor(props = {}) {
        super(props);
        this.type = 'image';
        this.src = props.src !== undefined ? props.src : '';
        this.initialValues.src = this.src;
        this.scheduledValues.src = this.src;
    }
}

const Img = ImgNode;

// --- Alpine App Initialization ---
document.addEventListener('alpine:init', () => {
    Alpine.data('beastApp', () => ({
        currentFrame: 0,
        totalFrames: 300,
        fps: 60,
        playing: false,
        timelineZoom: 10,
        timelineScroll: 0,
        
        compileError: '',
        
        // Panel Visibility
        settingsOpen: true,
        propertiesOpen: true,
        timelineOpen: true,

        // Viewport Settings
        gridActive: true,
        postProcessingActive: false,
        exportFormat: 'webm',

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

        init() {
            this.mainCanvas = document.getElementById('beast-canvas');
            
            // WebGL Renderer
            this.renderer = new WebGLRenderer(this.mainCanvas);
            this.gl = this.renderer.gl;
            this.imageCache = {};

            this.timelineCanvas = document.getElementById('timeline-canvas');
            this.timelineCtx = this.timelineCanvas.getContext('2d');
            this.timelineContainer = document.getElementById('timeline-canvas-container');

            // Active Scene Container
            this.activeScene = new Scene();
            
            this.initUI();
            this.setupResizers();
            this.resizeTimeline();
            this.recenterView();
            window.addEventListener('resize', () => this.resizeTimeline());

            // Load settings
            this.loadSettings();

            // Set up watches to save settings automatically
            this.$watch('gridActive', () => { this.saveSettings(); this.refreshSidePane(); });
            this.$watch('postProcessingActive', () => { this.saveSettings(); this.refreshSidePane(); });
            this.$watch('viewport.scale', () => this.saveSettings());
            this.$watch('viewport.copyCoords', () => this.saveSettings());
            this.$watch('settingsOpen', () => this.saveSettings());
            this.$watch('propertiesOpen', () => this.saveSettings());
            this.$watch('timelineOpen', () => this.saveSettings());
            this.$watch('fps', () => this.saveSettings());
            this.$watch('exportFormat', () => this.saveSettings());

            // Load and compile bundled animation
            this.compileCode();

            // Framerate Calibrated Playback Loop
            let lastTime = performance.now();
            const loop = (now) => {
                const elapsed = now - lastTime;
                const frameDuration = 1000 / this.fps;

                if (this.playing) {
                    if (elapsed >= frameDuration) {
                        const framesToAdvance = Math.floor(elapsed / frameDuration);
                        this.currentFrame = (this.currentFrame + framesToAdvance) % this.totalFrames;
                        lastTime = now - (elapsed % frameDuration);
                    }
                } else {
                    lastTime = now;
                }

                this.render();
                requestAnimationFrame(loop);
            };
            
            requestAnimationFrame((now) => {
                lastTime = now;
                loop(now);
            });

            this.setupTimelineInteraction();
            this.setupViewportInteraction();

            // Keyboard Shortcuts
            window.addEventListener('keydown', (e) => {
                if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.isContentEditable) {
                    return;
                }
                const key = e.key.toLowerCase();
                if (key === 'g') {
                    this.gridActive = !this.gridActive;
                    this.refreshSidePane();
                } else if (key === 'p') {
                    this.postProcessingActive = !this.postProcessingActive;
                    this.refreshSidePane();
                }
            });
        },

        togglePlayback() {
            this.playing = !this.playing;
        },

        saveSettings() {
            const root = document.documentElement;
            const settings = {
                gridActive: this.gridActive,
                postProcessingActive: this.postProcessingActive,
                scale: this.viewport.scale,
                copyCoords: this.viewport.copyCoords,
                settingsOpen: this.settingsOpen,
                propertiesOpen: this.propertiesOpen,
                timelineOpen: this.timelineOpen,
                fps: this.fps,
                exportFormat: this.exportFormat,
                resolution: this.renderer ? `${this.mainCanvas.width}x${this.mainCanvas.height}` : '1920x1080',
                settingsWidth: getComputedStyle(root).getPropertyValue('--settings-width').trim(),
                propertiesWidth: getComputedStyle(root).getPropertyValue('--properties-width').trim(),
                timelineHeight: getComputedStyle(root).getPropertyValue('--timeline-height').trim()
            };
            localStorage.setItem('beast_canvas_settings', JSON.stringify(settings));
        },

        loadSettings() {
            try {
                const settingsStr = localStorage.getItem('beast_canvas_settings');
                if (settingsStr) {
                    const settings = JSON.parse(settingsStr);
                    if (settings.gridActive !== undefined) this.gridActive = settings.gridActive;
                    if (settings.postProcessingActive !== undefined) this.postProcessingActive = settings.postProcessingActive;
                    if (settings.scale !== undefined) this.viewport.scale = settings.scale;
                    if (settings.copyCoords !== undefined) this.viewport.copyCoords = settings.copyCoords;
                    if (settings.settingsOpen !== undefined) this.settingsOpen = settings.settingsOpen;
                    if (settings.propertiesOpen !== undefined) this.propertiesOpen = settings.propertiesOpen;
                    if (settings.timelineOpen !== undefined) this.timelineOpen = settings.timelineOpen;
                    if (settings.fps !== undefined) this.fps = settings.fps;
                    if (settings.exportFormat !== undefined) this.exportFormat = settings.exportFormat;

                    if (settings.resolution && this.renderer) {
                        const [w, h] = settings.resolution.split('x').map(Number);
                        this.renderer.resize(w, h);
                    }

                    const root = document.documentElement;
                    if (settings.settingsWidth) root.style.setProperty('--settings-width', settings.settingsWidth);
                    if (settings.propertiesWidth) root.style.setProperty('--properties-width', settings.propertiesWidth);
                    if (settings.timelineHeight) root.style.setProperty('--timeline-height', settings.timelineHeight);
                }
            } catch (e) {
                console.error("Failed to load settings from localStorage:", e);
            }
        },

        async compileCode() {
            try {
                // Fetch the bundled code recursively resolved by server
                const bundleRes = await fetch('/api/bundle');
                const bundleData = await bundleRes.json();
                
                if (!bundleData.success) {
                    throw new Error(bundleData.message);
                }

                const compiledJS = bundleData.code;

                // Strip ES6 modules imports & exports for in-browser evaluation
                const cleanedCode = compiledJS
                    .replace(/import\s+.*?;/g, '')
                    .replace(/export\s+default\s+/g, 'return ')
                    .replace(/;/g, ';\n'); // ensure returns are neat

                // Compile script to retrieve Scene or Project object
                const factory = new Function(
                    'Project', 'Scene', 'Circle', 'Rect', 'Text', 'Line', 'ShaderNode', 'Braille', 'GMRect', 'SoundVisualizer', 'Torch', 'SmartSVG', 'Img',
                    'linear', 'easeInOutCubic', 'easeInQuad', 'easeOutQuad', 'easeInOutQuad',
                    'easeInCubic', 'easeOutCubic', 'easeInExpo', 'easeOutExpo', 'easeInOutExpo',
                    `
                    ${cleanedCode}
                    `
                );

                const result = factory(
                    Project, Scene, Circle, Rect, Text, Line, ShaderNode, Braille, GMRect, SoundVisualizer, Torch, SmartSVG, Img,
                    easings.linear, easings.easeInOutCubic, easings.easeInQuad, easings.easeOutQuad, easings.easeInOutQuad,
                    easings.easeInCubic, easings.easeOutCubic, easings.easeInExpo, easings.easeOutExpo, easings.easeInOutExpo
                );

                if (!result || (!(result instanceof Scene) && !(result instanceof Project))) {
                    throw new Error("The animation script did not return a valid Scene or Project instance. Ensure you export a Scene/Project using 'export default scene;'.");
                }

                this.activeScene = result;
                this.compileError = '';
                
                // Calculate max animation duration to fit timeline automatically
                let maxTime = 5.0; // default duration minimum
                if (this.activeScene) {
                    if (this.activeScene instanceof Project) {
                        let accumulatedTime = 0;
                        this.activeScene.scenes.forEach(scene => {
                            let sceneDuration = 5.0; // default
                            scene.children.forEach(child => {
                                child.animations.forEach(anim => {
                                    if (anim.endTime > sceneDuration) {
                                        sceneDuration = anim.endTime;
                                    }
                                });
                            });
                            accumulatedTime += sceneDuration;
                        });
                        maxTime = accumulatedTime;
                    } else {
                        const allChildren = this.activeScene.getAllChildren();
                        allChildren.forEach(child => {
                            child.animations.forEach(anim => {
                                if (anim.endTime > maxTime) {
                                    maxTime = anim.endTime;
                                }
                            });
                        });
                    }
                }
                this.totalFrames = Math.max(30, Math.ceil(maxTime * this.fps));

                // Reset frame to evaluate properties
                this.currentFrame = 0;
                this.evaluateSceneAtFrame(0);

            } catch (err) {
                console.error("Compilation error:", err);
                this.compileError = err.message || err.toString();
            }
        },

        evaluateSceneAtFrame(targetFrame) {
            if (!this.activeScene) return;
            const time = targetFrame / this.fps;
            this.activeScene.evaluate(time);
        },

        initUI() {
            this.refreshSidePane();
        },



        refreshSidePane() {
            const container = document.getElementById('settings-sidebar');
            if (!container) return;
            container.innerHTML = '';
            
            const general = BeastUI.createFolder(container, 'General');
            BeastUI.addSelect(general, 'Resolution', [
                {label: '1920 x 1080 (16:9)', value: '1920x1080'},
                {label: '1080 x 1920 (9:16)', value: '1080x1920'},
                {label: '1080 x 1080 (1:1)', value: '1080x1080'}
            ], '1920x1080', v => {
                const [w, h] = v.split('x').map(Number);
                this.renderer.resize(w, h);
                this.recenterView();
            });
            BeastUI.addSlider(general, 'Duration (Frames)', this.totalFrames, 30, 3600, 1, v => this.totalFrames = v);
            BeastUI.addSlider(general, 'Frame Rate', this.fps, 12, 120, 1, v => this.fps = v);

            const preview = BeastUI.createFolder(container, 'Preview');
            BeastUI.addSlider(preview, 'Zoom', Math.round(this.viewport.scale * 100), 10, 200, 1, v => this.viewport.scale = v/100);
            BeastUI.addBoolean(preview, 'Grid Overlay', this.gridActive, v => this.gridActive = v);
            BeastUI.addBoolean(preview, 'Post-FX Pipeline', this.postProcessingActive, v => this.postProcessingActive = v);

            const rendering = BeastUI.createFolder(container, 'Rendering');
            BeastUI.addSelect(rendering, 'Export Format', [
                {label: 'WebM Video (Fast & HQ)', value: 'webm'},
                {label: 'PNG Sequence (ZIP)', value: 'png'}
            ], this.exportFormat, v => this.exportFormat = v);

            BeastUI.addButton(container, 'Export / Render Canvas', () => {
                this.exportAnimation();
            });
        },

        // Refreshes the Node Inspector dynamically
        refreshInspector() {
            const container = document.getElementById('right-sidebar');
            if (!container) return;
            container.innerHTML = '';
            
            if (!this.activeScene) {
                container.innerHTML = '<div style="padding: 16px; text-align: center; opacity: 0.5; font-size: 11px;">No active elements in scene. Add nodes in your script utilizing scene.add().</div>';
                return;
            }

            const children = (this.activeScene instanceof Project) ? this.activeScene.getAllChildren() : this.activeScene.children;
            if (!children || children.length === 0) {
                container.innerHTML = '<div style="padding: 16px; text-align: center; opacity: 0.5; font-size: 11px;">No active elements in scene. Add nodes in your script utilizing scene.add().</div>';
                return;
            }

            children.forEach(obj => {
                const folderContent = BeastUI.createFolder(container, `${obj.name} [${obj.type}]`);
                
                const rotVal = Math.round(obj.rotation);
                const opacVal = Math.round(obj.opacity * 100) / 100;
                const scaleVal = Math.round(obj.scale * 100) / 100;

                // Base coordinates & shape specific attributes
                const detailsRow = document.createElement('div');
                detailsRow.style.cssText = 'padding: 6px 16px; font-size: 11px; color: #aaa; display: flex; flex-wrap: wrap; gap: 12px; border-bottom: 1px solid #1a1a1a; line-height: 1.5;';
                
                if (obj.type === 'line') {
                    detailsRow.innerHTML = `
                        <span><strong>X1:</strong> ${Math.round(obj.x1)}</span>
                        <span><strong>Y1:</strong> ${Math.round(obj.y1)}</span>
                        <span><strong>X2:</strong> ${Math.round(obj.x2)}</span>
                        <span><strong>Y2:</strong> ${Math.round(obj.y2)}</span>
                        <span><strong>Thick:</strong> ${Math.round(obj.thickness)}</span>
                    `;
                } else {
                    detailsRow.innerHTML = `
                        <span><strong>X:</strong> ${Math.round(obj.x)}</span>
                        <span><strong>Y:</strong> ${Math.round(obj.y)}</span>
                        <span><strong>Scale:</strong> ${scaleVal}</span>
                    `;
                }
                folderContent.appendChild(detailsRow);

                const lookRow = document.createElement('div');
                lookRow.style.cssText = 'padding: 6px 16px; font-size: 11px; color: #aaa; display: flex; gap: 12px; border-bottom: 1px solid #1a1a1a;';
                lookRow.innerHTML = `<span><strong>Rot:</strong> ${rotVal}°</span> <span><strong>Opacity:</strong> ${opacVal}</span>`;
                
                if (obj.type === 'circle') {
                    lookRow.innerHTML += ` <span><strong>Radius:</strong> ${Math.round(obj.radius)}</span>`;
                } else if (obj.type === 'rect' || obj.type === 'shader') {
                    lookRow.innerHTML += ` <span><strong>W:</strong> ${Math.round(obj.width)}</span> <span><strong>H:</strong> ${Math.round(obj.height)}</span>`;
                } else if (obj.type === 'text') {
                    lookRow.innerHTML += ` <span><strong>Size:</strong> ${Math.round(obj.size)}</span>`;
                }
                folderContent.appendChild(lookRow);

                if (obj.fill !== undefined) {
                    const fillRow = document.createElement('div');
                    fillRow.style.cssText = 'padding: 6px 16px; font-size: 11px; color: #aaa; display: flex; gap: 12px; align-items: center;';
                    
                    const colorBox = document.createElement('div');
                    const fillColor = obj.fill || '#33a6ff';
                    colorBox.style.cssText = `width: 12px; height: 12px; background: ${fillColor}; border: 1px solid #444; border-radius: 2px;`;
                    fillRow.appendChild(colorBox);
                    
                    const colorLabel = document.createElement('span');
                    colorLabel.innerText = `Color: ${fillColor}`;
                    fillRow.appendChild(colorLabel);
                    folderContent.appendChild(fillRow);
                }
            });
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
            this.timelineZoom = Math.max(minZoom, Math.min(500, this.timelineZoom * factor));
        },

        fitTimeline() {
            this.timelineZoom = (this.timelineCanvas.width - 40) / this.totalFrames;
            this.timelineScroll = -20;
        },

        copyCoordinates() {
            if (!this.viewport.copyCoords) return;
            const coords = `${Math.round(this.viewport.mouseX)}, ${Math.round(this.viewport.mouseY)}`;
            navigator.clipboard.writeText(coords);
            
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
                const rect = this.mainCanvas.getBoundingClientRect();
                
                this.viewport.mouseX_screen = e.clientX;
                this.viewport.mouseY_screen = e.clientY;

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

        // --- Render Loops ---
        render() {
            this.renderWebGL();
            this.renderTimeline();
            
            // Update Scene Inspector Sidebar panel
            this.refreshInspector();
        },

        renderWebGL() {
            if (!this.renderer || !this.renderer.gl) return;

            const proj = this.renderer.getProjectionMatrix(this.mainCanvas.width, this.mainCanvas.height);
            const time = this.currentFrame / this.fps;

            // Reconstruct the active elements in sceneView at currentFrame
            this.evaluateSceneAtFrame(this.currentFrame);

            if (this.postProcessingActive) {
                this.renderer.renderToFramebuffer(() => {
                    this.renderer.clear();
                    this.drawScene(proj, time);
                });
                this.renderer.renderPostEffects(time);
            } else {
                this.gl.viewport(0, 0, this.mainCanvas.width, this.mainCanvas.height);
                this.renderer.clear();
                this.drawScene(proj, time);
            }
        },

        drawScene(projection, time) {
            if (!this.activeScene) return;
            const children = (this.activeScene instanceof Project) ? this.activeScene.getAllChildren() : this.activeScene.children;
            if (!children) return;

            children.forEach(obj => {
                if (obj.visible === false) return;

                const renderData = {
                    id: obj.id,
                    type: obj.type,
                    x: obj.x,
                    y: obj.y,
                    scale: obj.scale !== undefined ? obj.scale : 1.0,
                    rotation: obj.rotation,
                    opacity: obj.opacity,
                    width: obj.width !== undefined ? obj.width : 100,
                    height: obj.height !== undefined ? obj.height : 100,
                    radius: obj.radius !== undefined ? obj.radius : 50,
                    fill: obj.fill !== undefined ? obj.fill : '#33a6ff',
                    text: obj.text !== undefined ? obj.text : '',
                    size: obj.size !== undefined ? obj.size : 32,
                    font: obj.font !== undefined ? obj.font : 'Roboto',
                    fragmentShader: obj.fragmentShader,
                    _needsRecompile: obj._needsRecompile
                };

                const w = renderData.width * renderData.scale;
                const h = renderData.height * renderData.scale;
                const r = renderData.radius * renderData.scale;
                const sz = renderData.size * renderData.scale;

                if (renderData.type === 'rect') {
                    this.renderer.drawRect(renderData.x, renderData.y, w, h, renderData.rotation, renderData.fill, renderData.opacity, projection);
                } else if (renderData.type === 'circle') {
                    this.renderer.drawCircle(renderData.x, renderData.y, r, renderData.rotation, renderData.fill, renderData.opacity, projection);
                } else if (renderData.type === 'line') {
                    // Line drawn as a rotated rectangle centered between endpoints
                    const dx = obj.x2 - obj.x1;
                    const dy = obj.y2 - obj.y1;
                    const len = Math.sqrt(dx * dx + dy * dy);
                    const angle = Math.atan2(dy, dx) * 180 / Math.PI;
                    const cx = (obj.x1 + obj.x2) / 2;
                    const cy = (obj.y1 + obj.y2) / 2;
                    
                    this.renderer.drawRect(cx, cy, len, obj.thickness * renderData.scale, angle, renderData.fill, renderData.opacity, projection);
                } else if (renderData.type === 'text') {
                    this.renderer.drawText(renderData.x, renderData.y, renderData.text, sz, renderData.font, renderData.fill, renderData.opacity, projection);
                } else if (renderData.type === 'shader') {
                    const scaledObj = Object.assign({}, renderData, {
                        width: w,
                        height: h,
                        radius: r,
                        size: sz
                    });
                    this.renderer.drawShaderObject(scaledObj, this.currentFrame, this.totalFrames, time, projection);
                    obj._needsRecompile = renderData._needsRecompile;
                } else if (renderData.type === 'braille') {
                    const raisedDots = obj.raisedDots || [];
                    const rowGap = obj.rowGap || 30;
                    const colGap = obj.colGap || 15;
                    const scale = renderData.scale;
                    
                    const checkIsRaisedDot = (index) => raisedDots.includes(index + 1);
                    for (let i = 0; i < 6; i++) {
                        const isRaised = checkIsRaisedDot(i);
                        const row = i > 2 ? i - 3 : i;
                        const col = i <= 2 ? -1 : 1;
                        
                        const dx = renderData.x + col * colGap * scale;
                        const dy = renderData.y + (row - 1) * rowGap * scale;
                        const r = (isRaised ? 9 : 2.5) * scale;
                        const opacity = isRaised ? renderData.opacity : renderData.opacity * 0.4;
                        
                        this.renderer.drawCircle(dx, dy, r, renderData.rotation, '#ffffff', opacity, projection);
                    }
                    
                    if (obj.textVisibility && obj.text) {
                        const tx = renderData.x;
                        const ty = renderData.y + (rowGap * 2) * scale;
                        const size = 18 * scale;
                        this.renderer.drawText(tx, ty, obj.text, size, 'Roboto', '#ffffff', renderData.opacity, projection);
                    }
                    
                    const hlDots = obj.highlightDots || [];
                    const progress = obj.highlightProgress || 0;
                    if (hlDots.length > 0 && progress > 0) {
                        const HLPoints = [];
                        for (let i = 0; i < 12; i++) {
                            const col = i % 3;
                            const row = Math.floor(i / 3);
                            HLPoints[i] = {
                                x: renderData.x + (col - 1) * 1.9 * colGap * scale,
                                y: renderData.y + (row - 1.5) * rowGap * scale
                            };
                        }
                        
                        const properSHLDots = (() => {
                            const dotEdges = {
                                1: ["0-1", "1-4", "3-4", "0-3"],
                                2: ["3-4", "4-7", "6-7", "3-6"],
                                3: ["6-7", "7-10", "9-10", "6-9"],
                                4: ["1-2", "2-5", "4-5", "1-4"],
                                5: ["4-5", "5-8", "7-8", "4-7"],
                                6: ["7-8", "8-11", "10-11", "7-10"]
                            };
                            
                            const edgeCounts = {};
                            hlDots.forEach(dot => {
                                const edges = dotEdges[dot];
                                if (edges) {
                                    edges.forEach(edge => {
                                        edgeCounts[edge] = (edgeCounts[edge] || 0) + 1;
                                    });
                                }
                            });
                            
                            const boundaryEdges = Object.keys(edgeCounts)
                                .filter(edge => edgeCounts[edge] === 1)
                                .map(edge => edge.split('-').map(Number));
                            
                            if (boundaryEdges.length === 0) return [];
                            
                            const adj = {};
                            boundaryEdges.forEach(([u, v]) => {
                                if (!adj[u]) adj[u] = [];
                                if (!adj[v]) adj[v] = [];
                                adj[u].push(v);
                                adj[v].push(u);
                            });
                            
                            const visited = new Set();
                            const path = [];
                            let current = boundaryEdges[0][0];
                            path.push(current);
                            visited.add(current);
                            
                            let found = true;
                            while (found) {
                                found = false;
                                const neighbors = adj[current] || [];
                                for (let n of neighbors) {
                                    if (!visited.has(n)) {
                                        current = n;
                                        path.push(current);
                                        visited.add(current);
                                        found = true;
                                        break;
                                    }
                                }
                            }
                            return path;
                        })();
                        
                        const totalSegments = properSHLDots.length;
                        const visibleCount = Math.floor(totalSegments * progress);
                        const remainder = (totalSegments * progress) - visibleCount;
                        
                        for (let k = 0; k < totalSegments; k++) {
                            const pt1 = HLPoints[properSHLDots[k]];
                            const pt2 = HLPoints[properSHLDots[(k + 1) % totalSegments]];
                            if (!pt1 || !pt2) continue;
                            
                            if (k < visibleCount) {
                                const dx = pt2.x - pt1.x;
                                const dy = pt2.y - pt1.y;
                                const len = Math.sqrt(dx * dx + dy * dy);
                                const angle = Math.atan2(dy, dx) * 180 / Math.PI;
                                const cx = (pt1.x + pt2.x) / 2;
                                const cy = (pt1.y + pt2.y) / 2;
                                this.renderer.drawRect(cx, cy, len, 3 * scale, angle, '#ff9800', renderData.opacity, projection);
                            } else if (k === visibleCount && remainder > 0) {
                                const targetX = pt1.x + (pt2.x - pt1.x) * remainder;
                                const targetY = pt1.y + (pt2.y - pt1.y) * remainder;
                                const dx = targetX - pt1.x;
                                const dy = targetY - pt1.y;
                                const len = Math.sqrt(dx * dx + dy * dy);
                                const angle = Math.atan2(dy, dx) * 180 / Math.PI;
                                const cx = (pt1.x + targetX) / 2;
                                const cy = (pt1.y + targetY) / 2;
                                this.renderer.drawRect(cx, cy, len, 3 * scale, angle, '#ff9800', renderData.opacity, projection);
                            }
                        }
                    }
                } else if (renderData.type === 'gm-rect') {
                    const translucency = obj.translucency !== undefined ? obj.translucency : 0.9;
                    const darkness = obj.darkness !== undefined ? obj.darkness : 0.0;
                    const opacity = renderData.opacity * (1.0 - darkness * 0.5);
                    
                    // Translucent body
                    this.renderer.drawRect(renderData.x, renderData.y, w, h, renderData.rotation, '#ffffff', opacity * 0.12 * translucency, projection);
                    
                    // Borders
                    const thickness = 2 * renderData.scale;
                    const rRad = renderData.rotation * Math.PI / 180;
                    const c = Math.cos(rRad), s = Math.sin(rRad);
                    
                    const topX = renderData.x - s * (-h/2);
                    const topY = renderData.y + c * (-h/2);
                    this.renderer.drawRect(topX, topY, w, thickness, renderData.rotation, '#ffffff', opacity * 0.4, projection);
                    
                    const botX = renderData.x - s * (h/2);
                    const botY = renderData.y + c * (h/2);
                    this.renderer.drawRect(botX, botY, w, thickness, renderData.rotation, '#ffffff', opacity * 0.4, projection);
                    
                    const leftX = renderData.x + c * (-w/2);
                    const leftY = renderData.y + s * (-w/2);
                    this.renderer.drawRect(leftX, leftY, thickness, h, renderData.rotation, '#ffffff', opacity * 0.4, projection);
                    
                    const rightX = renderData.x + c * (w/2);
                    const rightY = renderData.y + s * (w/2);
                    this.renderer.drawRect(rightX, rightY, thickness, h, renderData.rotation, '#ffffff', opacity * 0.4, projection);
                } else if (renderData.type === 'sound-visualizer') {
                    const pointsCount = obj.points || 60;
                    const noise = obj.noise || 0.0;
                    const stroke = obj.stroke || '#ffffff';
                    const lineWidth = obj.lineWidth || 4;
                    const width = renderData.width * renderData.scale;
                    const height = renderData.height * renderData.scale;
                    
                    const localPoints = [];
                    for (let i = 0; i < pointsCount; i++) {
                        const lx = -width / 2 + i * (width / pointsCount);
                        const offsetNoise = Math.sin(i * 0.5 + time * 15.0 + Math.sin(i * 1.7)) * noise * (height / 20.0);
                        localPoints.push({ x: lx, y: offsetNoise });
                    }
                    
                    const rad = renderData.rotation * Math.PI / 180;
                    const c = Math.cos(rad), s = Math.sin(rad);
                    const worldPoints = localPoints.map(pt => ({
                        x: renderData.x + pt.x * c - pt.y * s,
                        y: renderData.y + pt.x * s + pt.y * c
                    }));
                    
                    for (let i = 0; i < worldPoints.length - 1; i++) {
                        const pt1 = worldPoints[i];
                        const pt2 = worldPoints[i+1];
                        const dx = pt2.x - pt1.x;
                        const dy = pt2.y - pt1.y;
                        const len = Math.sqrt(dx * dx + dy * dy);
                        const angle = Math.atan2(dy, dx) * 180 / Math.PI;
                        const cx = (pt1.x + pt2.x) / 2;
                        const cy = (pt1.y + pt2.y) / 2;
                        this.renderer.drawRect(cx, cy, len, lineWidth * renderData.scale, angle, stroke, renderData.opacity, projection);
                    }
                } else if (renderData.type === 'torch') {
                    const scale = renderData.scale;
                    const rad = renderData.rotation * Math.PI / 180;
                    const c = Math.cos(rad), s = Math.sin(rad);
                    
                    const localToWorld = (lx, ly) => ({
                        x: renderData.x + lx * c - ly * s,
                        y: renderData.y + lx * s + ly * c
                    });
                    
                    const beamOpacity = obj.beamOpacity !== undefined ? obj.beamOpacity : 0.0;
                    const beamSize = obj.beamSize !== undefined ? obj.beamSize : 900;
                    if (beamOpacity > 0) {
                        const startY1 = -42 * scale;
                        const startY2 = 42 * scale;
                        const endY1 = -beamSize * scale;
                        const endY2 = beamSize * scale;
                        const startX = 105 * 0.6 * scale;
                        const endX = 3000 * scale;
                        
                        const steps = 15;
                        for (let k = 0; k < steps; k++) {
                            const t1 = k / steps;
                            const t2 = (k + 1) / steps;
                            const x1 = startX + t1 * (endX - startX);
                            const x2 = startX + t2 * (endX - startX);
                            const yTop1 = startY1 + t1 * (endY1 - startY1);
                            const yTop2 = startY1 + t2 * (endY1 - startY1);
                            const yBot1 = startY2 + t1 * (endY2 - startY2);
                            const yBot2 = startY2 + t2 * (endY2 - startY2);
                            
                            const cx = (x1 + x2) / 2;
                            const cy = ((yTop1 + yTop2)/2 + (yBot1 + yBot2)/2) / 2;
                            const thickness = Math.abs((yBot1 + yBot2)/2 - (yTop1 + yTop2)/2);
                            
                            const pt = localToWorld(cx, cy);
                            const op = beamOpacity * (1.0 - t1 * 0.8) * renderData.opacity;
                            this.renderer.drawRect(pt.x, pt.y, (x2 - x1), thickness, renderData.rotation, '#fffbe5', op * 0.18, projection);
                        }
                    }
                    
                    const handlePt = localToWorld(0, 0);
                    this.renderer.drawRect(handlePt.x, handlePt.y, 180 * 0.6 * scale, 70 * 0.6 * scale, renderData.rotation, '#7B4B3A', renderData.opacity, projection);
                    
                    const buttonY = obj.buttonY !== undefined ? obj.buttonY : -35;
                    const buttonPt = localToWorld(18 * 0.6 * scale, buttonY * 0.6 * scale);
                    this.renderer.drawRect(buttonPt.x, buttonPt.y, 30 * 0.6 * scale, 35 * 0.6 * scale, renderData.rotation, '#FF9800', renderData.opacity, projection);
                    
                    const neckPt = localToWorld(105 * 0.6 * scale, 0);
                    this.renderer.drawRect(neckPt.x, neckPt.y, 20 * 0.6 * scale, 70 * 0.6 * scale, renderData.rotation, '#A1887F', renderData.opacity, projection);
                    
                    const conePt = localToWorld(120 * 0.6 * scale, 0);
                    this.renderer.drawRect(conePt.x, conePt.y, 16 * 0.6 * scale, 120 * 0.6 * scale, renderData.rotation, '#CFD8DC', renderData.opacity, projection);
                } else if (renderData.type === 'image' || renderData.type === 'smart-svg') {
                    const src = renderData.type === 'image' ? obj.src : obj.svg;
                    if (src) {
                        let img = this.imageCache[src];
                        if (!img) {
                            img = new Image();
                            img.src = src;
                            this.imageCache[src] = img;
                            img.onload = () => {
                                this.render();
                            };
                        }
                        
                        if (img.complete && img.naturalWidth > 0) {
                            const opacity = renderData.opacity * (renderData.type === 'smart-svg' ? obj.strokeProgress : 1.0);
                            this.renderer.drawImage(renderData.x, renderData.y, w, h, renderData.rotation, img, opacity, projection);
                        }
                    }
                }
            });

            if (this.gridActive) {
                this.drawWebGLGrid(projection);
            }
        },

        drawWebGLGrid(projection) {
            const step = 100;
            const w = this.mainCanvas.width;
            const h = this.mainCanvas.height;
            const gridColor = "#ffffff";
            const opacity = 0.05;

            for (let x = -w / 2; x <= w / 2; x += step) {
                this.renderer.drawRect(x, 0, 1, h, 0, gridColor, opacity, projection);
            }
            for (let y = -h / 2; y <= h / 2; y += step) {
                this.renderer.drawRect(0, y, w, 1, 0, gridColor, opacity, projection);
            }
            
            // Major axes lines
            this.renderer.drawRect(0, 0, 2, h, 0, "#33a6ff", 0.2, projection);
            this.renderer.drawRect(0, 0, w, 2, 0, "#33a6ff", 0.2, projection);
        },

        // --- Export Animation Methods ---
        async exportAnimation() {
            this.playing = false;
            
            if (this.exportFormat === 'png') {
                await this.exportPngSequence();
            } else if (this.exportFormat === 'webm') {
                await this.exportWebmVideo();
            }
        },

        async exportPngSequence() {
            const zip = new JSZip();
            const originalFrame = this.currentFrame;
            
            for (let f = 0; f < this.totalFrames; f++) {
                this.currentFrame = f;
                this.renderWebGL();
                
                const blob = await new Promise(resolve => this.mainCanvas.toBlob(resolve, 'image/png'));
                const filename = `frame_${f.toString().padStart(4, '0')}.png`;
                zip.file(filename, blob);
            }

            this.currentFrame = originalFrame;
            this.render();

            const content = await zip.generateAsync({ type: 'blob' });
            const link = document.createElement('a');
            link.href = URL.createObjectURL(content);
            link.download = 'beast_canvas_sequence.zip';
            link.click();
            alert("PNG sequence export complete!");
        },

        async exportWebmVideo() {
            const hasWebCodecs = typeof window.VideoEncoder === 'function';
            const hasWebmMuxer = typeof WebMMuxer === 'object';
            
            if (hasWebCodecs && hasWebmMuxer) {
                await this.exportWebmWebCodecs();
            } else {
                this.exportVideoMediaRecorder();
            }
        },

        async exportWebmWebCodecs() {
            const originalFrame = this.currentFrame;
            this.currentFrame = 0;
            
            try {
                const muxer = new WebMMuxer.Muxer({
                    target: new WebMMuxer.ArrayBufferTarget(),
                    video: {
                        codec: 'V_VP9',
                        width: this.mainCanvas.width,
                        height: this.mainCanvas.height
                    }
                });

                const encoder = new VideoEncoder({
                    output: (chunk, metadata) => muxer.addVideoChunk(chunk, metadata),
                    error: (e) => {
                        throw new Error(`VideoEncoder Error: ${e.message}`);
                    }
                });

                encoder.configure({
                    codec: 'vp09.00.10.08',
                    width: this.mainCanvas.width,
                    height: this.mainCanvas.height,
                    bitrate: 1.2e7,
                    framerate: this.fps
                });

                for (let f = 0; f < this.totalFrames; f++) {
                    this.currentFrame = f;
                    this.renderWebGL();

                    const timestampUs = (f * 1000000) / this.fps;
                    const frame = new VideoFrame(this.mainCanvas, { 
                        timestamp: timestampUs,
                        duration: 1000000 / this.fps 
                    });

                    encoder.encode(frame, { keyFrame: f % 30 === 0 });
                    frame.close();
                }

                await encoder.flush();
                muxer.finalize();

                const buffer = muxer.target.buffer;
                const blob = new Blob([buffer], { type: 'video/webm' });
                
                const link = document.createElement('a');
                link.href = URL.createObjectURL(blob);
                link.download = 'beast_canvas_render.webm';
                link.click();
                
                this.currentFrame = originalFrame;
                this.render();
                alert("WebGL WebM export complete!");

            } catch (err) {
                console.error("WebCodecs failed. Using real-time MediaRecorder fallback.", err);
                this.exportVideoMediaRecorder();
            }
        },

        exportVideoMediaRecorder() {
            this.currentFrame = 0;
            this.playing = false;

            const stream = this.mainCanvas.captureStream(this.fps);
            let options = { mimeType: 'video/webm;codecs=vp9' };
            if (!MediaRecorder.isTypeSupported(options.mimeType)) {
                options = { mimeType: 'video/webm;codecs=vp8' };
            }
            if (!MediaRecorder.isTypeSupported(options.mimeType)) {
                options = { mimeType: 'video/webm' };
            }

            const mediaRecorder = new MediaRecorder(stream, options);
            const chunks = [];

            mediaRecorder.ondataavailable = (e) => {
                if (e.data.size > 0) chunks.push(e.data);
            };

            mediaRecorder.onstop = () => {
                const blob = new Blob(chunks, { type: 'video/webm' });
                const link = document.createElement('a');
                link.href = URL.createObjectURL(blob);
                link.download = 'beast_canvas_rec.webm';
                link.click();
                alert("Real-time recording export complete!");
            };

            mediaRecorder.start();
            this.playing = true;
            
            const checkEnd = setInterval(() => {
                if (this.currentFrame >= this.totalFrames - 1) {
                    this.playing = false;
                    clearInterval(checkEnd);
                    mediaRecorder.stop();
                }
            }, 1000 / this.fps);
        },

        // --- Timeline Canvas Renderer ---
        renderTimeline() {
            if (!this.timelineCtx) return;
            const ctx = this.timelineCtx;
            const w = this.timelineCanvas.width;
            const h = this.timelineCanvas.height;
            const zoom = this.timelineZoom;
            const scroll = this.timelineScroll;

            ctx.fillStyle = '#141414';
            ctx.fillRect(0, 0, w, h);

            // Draw Project Scene Blocks if this is a sequenced project
            if (this.activeScene && this.activeScene.scenes && this.activeScene.scenes.length > 0) {
                let accumulatedTime = 0;
                const trackY = 28;
                const trackH = 22;

                const colors = [
                    'rgba(51, 166, 255, 0.12)', // light blue
                    'rgba(129, 140, 248, 0.12)', // indigo
                    'rgba(167, 139, 250, 0.12)', // violet
                    'rgba(244, 63, 94, 0.12)',   // rose
                    'rgba(234, 179, 8, 0.12)'    // yellow
                ];
                const borderColors = [
                    '#33a6ff',
                    '#818cf8',
                    '#a78bfa',
                    '#f43f5e',
                    '#eab308'
                ];

                this.activeScene.scenes.forEach((scene, index) => {
                    // Calculate scene duration
                    let sceneDuration = 5.0; // default
                    scene.children.forEach(child => {
                        child.animations.forEach(anim => {
                            if (anim.endTime > sceneDuration) {
                                sceneDuration = anim.endTime;
                            }
                        });
                    });

                    const startFrame = accumulatedTime * this.fps;
                    const endFrame = (accumulatedTime + sceneDuration) * this.fps;

                    const sx = startFrame * zoom - scroll;
                    const ex = endFrame * zoom - scroll;
                    const sw = ex - sx;

                    if (sx < w && ex > 0) {
                        const colIndex = index % colors.length;
                        
                        // Draw block background
                        ctx.fillStyle = colors[colIndex];
                        ctx.fillRect(sx, trackY, sw, trackH);

                        // Draw left border line
                        ctx.strokeStyle = borderColors[colIndex];
                        ctx.lineWidth = 2;
                        ctx.beginPath();
                        ctx.moveTo(sx, trackY);
                        ctx.lineTo(sx, trackY + trackH);
                        ctx.stroke();

                        // Draw scene label (name or file)
                        const sceneName = `${scene.name || `Scene ${index + 1}`} (${sceneDuration.toFixed(1)}s)`;
                        
                        ctx.fillStyle = borderColors[colIndex];
                        ctx.font = 'bold 9px monospace';
                        ctx.textAlign = 'left';
                        ctx.textBaseline = 'middle';
                        
                        // Crop text if block is too narrow
                        const labelText = ctx.measureText(sceneName).width < sw - 16 ? sceneName : '';
                        if (labelText) {
                            ctx.fillText(labelText, sx + 8, trackY + trackH / 2);
                        }
                    }

                    accumulatedTime += sceneDuration;
                });
            }

            // Tick marks calculations
            const minSpacing = 60;
            const framesPerStep = Math.max(1, Math.ceil(minSpacing / zoom));
            
            const possibleSteps = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000];
            const step = possibleSteps.find(s => s >= framesPerStep) || 1000;
            const minorStep = Math.max(1, Math.floor(step / 5));

            // Draw Ruler background
            ctx.fillStyle = '#1a1a1a';
            ctx.fillRect(0, 0, w, 24);
            ctx.strokeStyle = '#333';
            ctx.beginPath(); ctx.moveTo(0, 24); ctx.lineTo(w, 24); ctx.stroke();

            // Draw grid ticks
            ctx.fillStyle = '#666';
            ctx.font = '10px monospace';
            ctx.textAlign = 'center';
            
            const startFrame = Math.floor(scroll / zoom / step) * step;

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

            // Code animations playhead guide:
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
                const mouseX = e.clientX - rect.left;
                const mouseY = e.clientY - rect.top;
                
                if (e.button === 1 || (e.button === 0 && e.altKey)) {
                    isPanning = true;
                    lastMouseX = e.clientX;
                } else if (mouseY < 24) {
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
                
                const zoomFactor = e.deltaY > 0 ? 0.8 : 1.2;
                const minZoom = (this.timelineCanvas.width - 40) / this.totalFrames;
                this.timelineZoom = Math.max(minZoom, Math.min(500, this.timelineZoom * zoomFactor));
                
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
            this.createResizer(document.getElementById('resizer-settings'), 'v', (dx) => {
                const initialWidth = parseInt(getComputedStyle(root).getPropertyValue('--settings-width') || '320');
                const newWidth = Math.max(150, Math.min(600, initialWidth + dx));
                root.style.setProperty('--settings-width', `${newWidth}px`);
                this.resizeTimeline();
                this.saveSettings();
            });
            this.createResizer(document.getElementById('resizer-properties'), 'v', (dx) => {
                const initialWidth = parseInt(getComputedStyle(root).getPropertyValue('--properties-width') || '320');
                const newWidth = Math.max(150, Math.min(600, initialWidth - dx));
                root.style.setProperty('--properties-width', `${newWidth}px`);
                this.resizeTimeline();
                this.saveSettings();
            });
            this.createResizer(document.getElementById('resizer-timeline'), 'h', (dy) => {
                const initialHeight = parseInt(getComputedStyle(root).getPropertyValue('--timeline-height'));
                const newHeight = Math.max(50, Math.min(600, initialHeight - dy));
                root.style.setProperty('--timeline-height', `${newHeight}px`);
                this.resizeTimeline();
                this.saveSettings();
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
