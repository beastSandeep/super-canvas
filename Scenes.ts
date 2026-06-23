import { Project } from "./library";
import intro from "./scenes/intro.js";
import shapes from "./scenes/shapes.js";
import shader from "./scenes/shader.js";
import componentsDemo from "./scenes/components_demo.js";

const project = new Project();
// project.add(intro);
// project.add(shapes);
// project.add(shader);
project.add(componentsDemo);

export default project;
