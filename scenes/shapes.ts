import { Scene, Circle, Rect } from '../library';

const scene = new Scene();

const circle = new Circle({
    x: -200,
    y: 0,
    radius: 70,
    fill: '#33a6ff'
});
scene.add(circle);

const rect = new Rect({
    x: 300,
    y: 0,
    width: 140,
    height: 140,
    fill: '#eab308'
});
scene.add(rect);

circle.animate({ x: 0, scale: 1.3 }, { duration: 1.5 });
rect.animate({ x: 0, rotation: 180 }, { duration: 1.5, delay: -1.5 });

export default scene;
