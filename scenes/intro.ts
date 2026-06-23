import { Scene, Text } from "../library";

const scene = new Scene();

const title = new Text({
  text: "Manim JS Sequencer",
  x: 0,
  y: 0,
  size: 100,
  fill: "#ff4b4b",
  opacity: 0,
});
scene.add(title);

title.animate({ opacity: 1, scale: 1.2 }, { duration: 1.5 });
title.animate({ y: -100 }, { duration: 1.0 });

export default scene;
