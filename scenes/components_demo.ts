import { Scene, GMRect, SoundVisualizer, Torch, Braille, Img } from '../library';

const scene = new Scene();

// 1. Frosted glassmorphic card in the center
const glassCard = new GMRect({
    x: 0,
    y: 0,
    width: 650,
    height: 420,
    translucency: 0.95,
    blurstrength: 25,
    opacity: 0
});
scene.add(glassCard);

// 2. Sound Visualizer waving inside card
const visualizer = new SoundVisualizer({
    x: 0,
    y: -80,
    width: 450,
    height: 80,
    points: 40,
    noise: 0,
    stroke: '#ff4b4b',
    lineWidth: 3,
    opacity: 0
});
scene.add(visualizer);

// 3. Braille Code shape on the left
const brailleCode = new Braille({
    x: -160,
    y: 80,
    scale: 2.0,
    raisedDots: [1, 2, 3, 6],
    text: "Letter L",
    textVisibility: false,
    opacity: 0
});
scene.add(brailleCode);

// 4. Flashlight Torch on the right
const flashlight = new Torch({
    x: 180,
    y: 80,
    scale: 1.0,
    isOn: false,
    rotation: 180,
    opacity: 0
});
scene.add(flashlight);

// 5. Tech / Brain SVG image
const brainImg = new Img({
    x: 0,
    y: 280,
    width: 100,
    height: 100,
    src: '/what_is_code_clone/src/assets/img/brain.svg',
    opacity: 0
});
scene.add(brainImg);

// --- ANIMATION TIMELINE ---

// Phase 1: Reveal layout
glassCard.fadeIn(1.0);
visualizer.fadeIn(1.0, { delay: -0.5 });
brainImg.fadeIn(1.0, { delay: -0.3 });

// Phase 2: Run wave animation
visualizer.run(2.0);

// Phase 3: Reveal flashlight and braille grid
flashlight.animate({ opacity: 1.0 }, { duration: 0.8 });
brailleCode.animate({ opacity: 1.0 }, { duration: 0.8, delay: -0.8 });

// Phase 4: Flashlight activation and beam scaling
flashlight.blink(6, 0.08);
flashlight.on(0.2);
flashlight.beam(1200, 1.0);

// Phase 5: Reveal Braille text and outline path highlighting
brailleCode.showText(0.8);
brailleCode.highLight([1, 2, 3, 6], 1.5, { delay: 0.2 });

export default scene;
