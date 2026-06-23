/**
 * @fileoverview Animation Library for Beast Canvas in TypeScript.
 */

export interface EasingMap {
    [key: string]: (t: number) => number;
}

export const easings: EasingMap = {
    linear: t => t,
    easeInOutCubic: t => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2,
    easeInQuad: t => t * t,
    easeOutQuad: t => t * (2 - t),
    easeInOutQuad: t => t < 0.5 ? 2 * t * t : -1 + (4 - 2 * t) * t,
    easeInCubic: t => t * t * t,
    easeOutCubic: t => (--t) * t * t + 1,
    easeInExpo: t => t === 0 ? 0 : Math.pow(2, 10 * (t - 1)),
    easeOutExpo: t => t === 1 ? 1 : 1 - Math.pow(2, -10 * t),
    easeInOutExpo: (t: number): number => {
        if (t === 0) return 0;
        if (t === 1) return 1;
        if ((t /= 0.5) < 1) return 0.5 * Math.pow(2, 10 * (t - 1));
        return 0.5 * (-Math.pow(2, -10 * --t) + 2);
    }
};

export function getEasing(easeInput: string | ((t: number) => number)): (t: number) => number {
    if (typeof easeInput === 'function') return easeInput;
    return easings[easeInput] || easings.easeInOutCubic;
}

export function lerpColor(a: string, b: string, amount: number): string {
    const ah = a.replace('#', ''), bh = b.replace('#', '');
    const ar = parseInt(ah.substring(0, 2), 16), ag = parseInt(ah.substring(2, 4), 16), ab = parseInt(ah.substring(4, 6), 16);
    const br = parseInt(bh.substring(0, 2), 16), bg = parseInt(bh.substring(2, 4), 16), bb = parseInt(bh.substring(4, 6), 16);
    const rr = Math.round(ar + (br - ar) * amount);
    const rg = Math.round(ag + (bg - ag) * amount);
    const rb = Math.round(ab + (bb - ab) * amount);
    return `#${rr.toString(16).padStart(2, '0')}${rg.toString(16).padStart(2, '0')}${rb.toString(16).padStart(2, '0')}`;
}

export class Scene {
    public children: Node[];

    constructor() {
        this.children = [];
    }

    public add(node: Node): Scene {
        if (!(node instanceof Node)) {
            throw new TypeError("Scene.add: Argument must be an instance of Node.");
        }
        this.children.push(node);
        return this;
    }

    public getAllChildren(): Node[] {
        return this.children;
    }

    public evaluate(t: number): void {
        this.children.forEach(child => child.evaluate(t));
    }
}

export class Project {
    public scenes: Scene[];

    constructor() {
        this.scenes = [];
    }

    public add(scene: Scene): Project {
        if (!(scene instanceof Scene)) {
            throw new TypeError("Project.add: Argument must be an instance of Scene.");
        }
        this.scenes.push(scene);
        return this;
    }

    public getAllChildren(): Node[] {
        let all: Node[] = [];
        this.scenes.forEach(scene => {
            all = all.concat(scene.children);
        });
        return all;
    }

    public evaluate(t: number): void {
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

export interface NodeProps {
    id?: number;
    name?: string;
    x?: number;
    y?: number;
    scale?: number;
    rotation?: number;
    opacity?: number;
    width?: number;
    height?: number;
    fill?: string;
    visible?: boolean;
    [key: string]: any;
}

export interface AnimationDefinition {
    property: string;
    from: any;
    to: any;
    startTime: number;
    duration: number;
    endTime: number;
    easing: string | ((t: number) => number);
}

export class Node {
    public id: number;
    public name: string;
    public type: string;
    public initialValues: { [key: string]: any };
    
    public x: number;
    public y: number;
    public scale: number;
    public rotation: number;
    public opacity: number;
    public width: number;
    public height: number;
    public fill: any;
    public visible: boolean;
    public shadowColor: string;
    public shadowBlur: number;

    public scheduledValues: { [key: string]: any };
    public animations: AnimationDefinition[];
    public cursor: number;

    constructor(props: NodeProps = {}) {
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
        this.cursor = 0;
    }

    public animate(properties: { [key: string]: any }, options: { duration?: number; delay?: number; easing?: string | ((t: number) => number) } = {}): Node {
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

    public fadeIn(duration = 1.0, options = {}): Node {
        return this.animate({ opacity: 1.0 }, Object.assign({ duration }, options));
    }

    public fadeOut(duration = 1.0, options = {}): Node {
        return this.animate({ opacity: 0.0 }, Object.assign({ duration }, options));
    }

    public moveTo(x: number, y: number, duration = 1.0, options = {}): Node {
        return this.animate({ x, y }, Object.assign({ duration }, options));
    }

    public scaleTo(targetScale: number, duration = 1.0, options = {}): Node {
        return this.animate({ scale: targetScale }, Object.assign({ duration }, options));
    }

    public rotateTo(angleInDegrees: number, duration = 1.0, options = {}): Node {
        return this.animate({ rotation: angleInDegrees }, Object.assign({ duration }, options));
    }

    public colorTo(colorHex: string, duration = 1.0, options = {}): Node {
        return this.animate({ fill: colorHex }, Object.assign({ duration }, options));
    }

    public evaluate(t: number): void {
        for (const [propName, initVal] of Object.entries(this.initialValues)) {
            this[propName] = initVal;
        }

        const propAnims: { [key: string]: AnimationDefinition[] } = {};
        for (const anim of this.animations) {
            if (!propAnims[anim.property]) {
                propAnims[anim.property] = [];
            }
            propAnims[anim.property].push(anim);
        }

        for (const [propName, anims] of Object.entries(propAnims)) {
            anims.sort((a, b) => a.startTime - b.startTime);

            let activeAnim: AnimationDefinition | null = null;
            let lastCompletedAnim: AnimationDefinition | null = null;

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

export interface CircleProps extends NodeProps {
    radius?: number;
}

export class Circle extends Node {
    public radius: number;

    constructor(props: CircleProps = {}) {
        super(props);
        this.type = 'circle';
        this.initialValues.radius = props.radius !== undefined ? props.radius : (props.width !== undefined ? props.width / 2 : 50);
        this.radius = this.initialValues.radius;
        this.scheduledValues.radius = this.initialValues.radius;
    }

    public radiusTo(targetRadius: number, duration = 1.0, options = {}): Circle {
        return this.animate({ radius: targetRadius }, Object.assign({ duration }, options)) as Circle;
    }
}

export class Rect extends Node {
    constructor(props: NodeProps = {}) {
        super(props);
        this.type = 'rect';
    }
}

export interface LineProps extends NodeProps {
    x1?: number;
    y1?: number;
    x2?: number;
    y2?: number;
    thickness?: number;
}

export class Line extends Node {
    public x1: number;
    public y1: number;
    public x2: number;
    public y2: number;
    public thickness: number;

    constructor(props: LineProps = {}) {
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

    public moveEndpoints(x1: number, y1: number, x2: number, y2: number, duration = 1.0, options = {}): Line {
        return this.animate({ x1, y1, x2, y2 }, Object.assign({ duration }, options)) as Line;
    }
}

export interface TextProps extends NodeProps {
    text?: string;
    size?: number;
    font?: string;
}

export class Text extends Node {
    public text: string;
    public size: number;
    public font: string;

    constructor(props: TextProps = {}) {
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

    public sizeTo(targetSize: number, duration = 1.0, options = {}): Text {
        return this.animate({ size: targetSize }, Object.assign({ duration }, options)) as Text;
    }
}

export interface ShaderProps extends NodeProps {
    fragmentShader?: string;
}

export class ShaderNode extends Node {
    public fragmentShader: string;
    public _needsRecompile: boolean;

    constructor(props: ShaderProps = {}) {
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

export interface BrailleProps extends NodeProps {
    raisedDots?: number[];
    rowGap?: number;
    colGap?: number;
    text?: string;
    textVisibility?: boolean;
}

export class Braille extends Node {
    public raisedDots: number[];
    public rowGap: number;
    public colGap: number;
    public text: string;
    public textVisibility: boolean;
    public highlightDots: number[];
    public highlightProgress: number;

    constructor(props: BrailleProps = {}) {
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

    public showText(duration = 1.0, options = {}): Braille {
        return this.animate({ textVisibility: true }, Object.assign({ duration }, options)) as Braille;
    }

    public highLight(dots: number[], duration = 1.0, options = {}): Braille {
        this.highlightDots = dots;
        this.scheduledValues.highlightDots = [...dots];
        return this.animate({ highlightProgress: 1.0 }, Object.assign({ duration }, options)) as Braille;
    }

    public unHighLight(duration = 1.0, options = {}): Braille {
        return this.animate({ highlightProgress: 0.0 }, Object.assign({ duration }, options)) as Braille;
    }
}

export interface GMRectProps extends NodeProps {
    translucency?: number;
    blurstrength?: number;
    darkness?: number;
    borderModifier?: number;
    removeShadow?: number;
}

export class GMRect extends Rect {
    public translucency: number;
    public blurstrength: number;
    public darkness: number;
    public borderModifier: number;
    public removeShadow: number;

    constructor(props: GMRectProps = {}) {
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

    public blurTo(targetStrength: number, duration = 1.0, options = {}): GMRect {
        return this.animate({ blurstrength: targetStrength }, Object.assign({ duration }, options)) as GMRect;
    }
}

export interface SoundVisualizerProps extends NodeProps {
    points?: number;
    noise?: number;
    stroke?: string;
    lineWidth?: number;
}

export class SoundVisualizer extends Node {
    public points: number;
    public noise: number;
    public stroke: string;
    public lineWidth: number;

    constructor(props: SoundVisualizerProps = {}) {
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

    public *run(duration = 2.0): any {
        this.animate({ noise: 6.0 }, { duration: duration * 0.8 });
        this.animate({ noise: 0.0 }, { duration: duration * 0.2 });
        return this;
    }
}

export interface TorchProps extends NodeProps {
    isOn?: boolean;
    beamSize?: number;
}

export class Torch extends Node {
    public isOn: boolean;
    public beamSize: number;
    public buttonY: number;
    public beamOpacity: number;

    constructor(props: TorchProps = {}) {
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

    public on(duration = 0.2, options = {}): Torch {
        this.isOn = true;
        this.scheduledValues.isOn = true;
        return this.animate({ beamOpacity: 1.0, buttonY: -28 }, Object.assign({ duration }, options)) as Torch;
    }

    public off(duration = 0.2, options = {}): Torch {
        this.isOn = false;
        this.scheduledValues.isOn = false;
        return this.animate({ beamOpacity: 0.0, buttonY: -35 }, Object.assign({ duration }, options)) as Torch;
    }

    public toggle(duration = 0.2, options = {}): Torch {
        if (this.isOn) {
            return this.off(duration, options);
        } else {
            return this.on(duration, options);
        }
    }

    public *blink(times = 4, interval = 0.08): any {
        for (let i = 0; i < times; i++) {
            const nextOn = i % 2 === 0;
            this.animate({
                beamOpacity: nextOn ? 1.0 : 0.0,
                buttonY: nextOn ? -28 : -35
            }, { duration: interval, easing: 'linear' });
        }
        return this;
    }

    public beam(size: number, duration = 0.5, options = {}): Torch {
        return this.animate({ beamSize: size }, Object.assign({ duration }, options)) as Torch;
    }
}

export interface SmartSVGProps extends NodeProps {
    svg?: string;
    strokeProgress?: number;
    fillProgress?: number;
    lineWidth?: number;
}

export class SmartSVG extends Node {
    public svg: string;
    public strokeProgress: number;
    public fillProgress: number;
    public lineWidth: number;

    constructor(props: SmartSVGProps = {}) {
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

    public reveal(strokeDuration = 1.0, fillDuration = 0.5, options = {}): SmartSVG {
        this.animate({ strokeProgress: 1.0 }, Object.assign({ duration: strokeDuration }, options));
        this.animate({ fillProgress: 1.0 }, Object.assign({ duration: fillDuration }, options));
        return this;
    }

    public hide(strokeDuration = 0.8, fillDuration = 0.3, options = {}): SmartSVG {
        this.animate({ fillProgress: 0.0 }, Object.assign({ duration: fillDuration }, options));
        this.animate({ strokeProgress: 0.0 }, Object.assign({ duration: strokeDuration }, options));
        return this;
    }
}

export interface ImgProps extends NodeProps {
    src?: string;
}

export class ImgNode extends Node {
    public src: string;

    constructor(props: ImgProps = {}) {
        super(props);
        this.type = 'image';
        this.src = props.src !== undefined ? props.src : '';
        this.initialValues.src = this.src;
        this.scheduledValues.src = this.src;
    }
}

export { ImgNode as Img };

export const linear = easings.linear;
export const easeInOutCubic = easings.easeInOutCubic;
export const easeInQuad = easings.easeInQuad;
export const easeOutQuad = easings.easeOutQuad;
export const easeInOutQuad = easings.easeInOutQuad;
export const easeInCubic = easings.easeInCubic;
export const easeOutCubic = easings.easeOutCubic;
export const easeInExpo = easings.easeInExpo;
export const easeOutExpo = easings.easeOutExpo;
export const easeInOutExpo = easings.easeInOutExpo;

export interface GradientStop {
    offset: number;
    color: string;
}

export interface GradientProps {
    stops?: GradientStop[];
    fromX?: number;
    fromY?: number;
    toX?: number;
    toY?: number;
    type?: string;
    [key: string]: any;
}

export class Gradient {
    public stops: GradientStop[];
    public fromX: number;
    public fromY: number;
    public toX: number;
    public toY: number;
    public type: string;

    constructor(props: GradientProps = {}) {
        this.stops = props.stops || [];
        this.fromX = props.fromX || 0;
        this.fromY = props.fromY || -50;
        this.toX = props.toX || 0;
        this.toY = props.toY || 50;
        this.type = props.type || 'linear';
    }
}

