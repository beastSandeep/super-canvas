/**
 * WebGLRenderer - A clean, powerful WebGL 2D renderer for creative animation makers.
 * Supports standard shapes, text texture mapping, custom fragment shaders, and global post-processing.
 */
class WebGLRenderer {
    constructor(canvas) {
        this.canvas = canvas;
        this.gl = canvas.getContext('webgl', { 
            premultipliedAlpha: false,
            alpha: true,
            antialias: true,
            preserveDrawingBuffer: true // Crucial for image & video export!
        });
        
        if (!this.gl) {
            console.error("WebGL not supported by this browser.");
            return;
        }

        this.initGL();
    }

    initGL() {
        const gl = this.gl;

        // Basic setup
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

        // Shared unit quad buffers (for rects, circles, shader planes)
        // Position coords (0 to 1) and texture coords (0 to 1)
        this.quadBuffer = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, this.quadBuffer);
        const vertices = new Float32Array([
            // x,   y,   u,   v
            -0.5, -0.5,  0.0, 0.0,
             0.5, -0.5,  1.0, 0.0,
            -0.5,  0.5,  0.0, 1.0,
            -0.5,  0.5,  0.0, 1.0,
             0.5, -0.5,  1.0, 0.0,
             0.5,  0.5,  1.0, 1.0,
        ]);
        gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.STATIC_DRAW);

        // Compile built-in shader programs
        this.colorProgram = this.createProgram(this.vsSource, this.fsColorSource);
        this.circleProgram = this.createProgram(this.vsSource, this.fsCircleSource);
        this.textureProgram = this.createProgram(this.vsSource, this.fsTextureSource);
        
        // Cache shader program for shader-objects
        this.shaderCache = new Map();

        // Framebuffer setup for Post-Processing
        this.setupPostProcessing();
    }

    setupPostProcessing() {
        const gl = this.gl;
        
        // Create framebuffer
        this.framebuffer = gl.createFramebuffer();
        gl.bindFramebuffer(gl.FRAMEBUFFER, this.framebuffer);

        // Create texture to render into
        this.targetTexture = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, this.targetTexture);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, this.canvas.width, this.canvas.height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

        // Attach texture to framebuffer
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.targetTexture, 0);

        // Unbind
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        gl.bindTexture(gl.TEXTURE_2D, null);

        // Post-Processing Shader (Vignette + Chromatic Aberration + Subtle Noise)
        this.postProgram = this.createProgram(this.vsPostSource, this.fsPostSource);
    }

    resize(width, height) {
        const gl = this.gl;
        if (!gl) return;
        
        this.canvas.width = width;
        this.canvas.height = height;
        gl.viewport(0, 0, width, height);

        // Recreate post-processing texture with new size
        gl.bindTexture(gl.TEXTURE_2D, this.targetTexture);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
        gl.bindTexture(gl.TEXTURE_2D, null);
    }

    // --- WebGL Helper Utilities ---

    createShader(type, source) {
        const gl = this.gl;
        const shader = gl.createShader(type);
        gl.shaderSource(shader, source);
        gl.compileShader(shader);
        const success = gl.getShaderParameter(shader, gl.COMPILE_STATUS);
        if (success) return shader;
        
        const log = gl.getShaderInfoLog(shader);
        gl.deleteShader(shader);
        throw new Error(log);
    }

    createProgram(vsSource, fsSource) {
        const gl = this.gl;
        const vertexShader = this.createShader(gl.VERTEX_SHADER, vsSource);
        const fragmentShader = this.createShader(gl.FRAGMENT_SHADER, fsSource);
        const program = gl.createProgram();
        gl.attachShader(program, vertexShader);
        gl.attachShader(program, fragmentShader);
        gl.linkProgram(program);
        const success = gl.getProgramParameter(program, gl.LINK_STATUS);
        if (success) return program;
        
        const log = gl.getProgramInfoLog(program);
        gl.deleteProgram(program);
        throw new Error(log);
    }

    hexToRgba(hex, alpha = 1.0) {
        hex = hex.replace('#', '');
        if (hex.length === 3) {
            hex = hex.split('').map(c => c + c).join('');
        }
        const r = parseInt(hex.substring(0, 2), 16) / 255;
        const g = parseInt(hex.substring(2, 4), 16) / 255;
        const b = parseInt(hex.substring(4, 6), 16) / 255;
        return [r, g, b, alpha];
    }

    getProjectionMatrix(width, height) {
        // Orthographic projection matrix centered at (0, 0)
        // Mapping [-w/2, w/2] and [-h/2, h/2] to WebGL clip space [-1, 1]
        // Y-axis points downward
        return [
            2 / width, 0,           0,
            0,         -2 / height, 0,
            0,         0,           1
        ];
    }

    multiplyMatrices(a, b) {
        const a00 = a[0*3+0], a01 = a[0*3+1], a02 = a[0*3+2];
        const a10 = a[1*3+0], a11 = a[1*3+1], a12 = a[1*3+2];
        const a20 = a[2*3+0], a21 = a[2*3+1], a22 = a[2*3+2];
        const b00 = b[0*3+0], b01 = b[0*3+1], b02 = b[0*3+2];
        const b10 = b[1*3+0], b11 = b[1*3+1], b12 = b[1*3+2];
        const b20 = b[2*3+0], b21 = b[2*3+1], b22 = b[2*3+2];
        return [
            b00 * a00 + b01 * a10 + b02 * a20,
            b00 * a01 + b01 * a11 + b02 * a21,
            b00 * a02 + b01 * a12 + b02 * a22,
            b10 * a00 + b11 * a10 + b12 * a20,
            b10 * a01 + b11 * a11 + b12 * a21,
            b10 * a02 + b11 * a12 + b12 * a22,
            b20 * a00 + b21 * a10 + b22 * a20,
            b20 * a01 + b21 * a11 + b22 * a21,
            b20 * a02 + b21 * a12 + b22 * a22
        ];
    }

    getTransformationMatrix(x, y, rotationDegrees, scaleX, scaleY) {
        const rad = rotationDegrees * Math.PI / 180;
        const c = Math.cos(rad);
        const s = Math.sin(rad);

        // Translate
        const translate = [
            1, 0, 0,
            0, 1, 0,
            x, y, 1
        ];

        // Rotate
        const rotate = [
            c, -s, 0,
            s,  c, 0,
            0,  0, 1
        ];

        // Scale
        const scale = [
            scaleX, 0,      0,
            0,      scaleY, 0,
            0,      0,      1
        ];

        return this.multiplyMatrices(this.multiplyMatrices(translate, rotate), scale);
    }

    // --- Core Draw Loops ---

    clear(r = 0.04, g = 0.04, b = 0.04, a = 1) {
        const gl = this.gl;
        gl.clearColor(r, g, b, a);
        gl.clear(gl.COLOR_BUFFER_BIT);
    }

    bindQuadBuffers(program) {
        const gl = this.gl;
        
        gl.useProgram(program);
        gl.bindBuffer(gl.ARRAY_BUFFER, this.quadBuffer);

        const posLoc = gl.getAttribLocation(program, "a_position");
        const texLoc = gl.getAttribLocation(program, "a_texCoord");

        // Set up attribute pointers safely (skip if optimized out / not present)
        if (posLoc >= 0) {
            gl.enableVertexAttribArray(posLoc);
            gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 16, 0);
        }

        if (texLoc >= 0) {
            gl.enableVertexAttribArray(texLoc);
            gl.vertexAttribPointer(texLoc, 2, gl.FLOAT, false, 16, 8);
        }
    }

    drawRect(x, y, width, height, rotation, fillVal, opacity, projection) {
        const gl = this.gl;
        const program = this.colorProgram;
        
        this.bindQuadBuffers(program);

        const modelMatrix = this.getTransformationMatrix(x, y, rotation, width, height);
        const mvp = this.multiplyMatrices(projection, modelMatrix);

        // Resolve Solid vs Gradient
        let useGrad = 0;
        let color1 = fillVal || '#ffffff';
        let color2 = '#ffffff';
        if (fillVal && typeof fillVal === 'object' && fillVal.stops && fillVal.stops.length > 0) {
            color1 = fillVal.stops[0].color;
            color2 = fillVal.stops[fillVal.stops.length - 1].color;
            useGrad = fillVal.type === 'radial' ? 2 : 1;
        }

        // Set Uniforms
        gl.uniformMatrix3fv(gl.getUniformLocation(program, "u_matrix"), false, mvp);
        gl.uniform4fv(gl.getUniformLocation(program, "u_color"), this.hexToRgba(color1, opacity));
        
        const color2Loc = gl.getUniformLocation(program, "u_color2");
        const useGradLoc = gl.getUniformLocation(program, "u_useGradient");
        if (color2Loc) gl.uniform4fv(color2Loc, this.hexToRgba(color2, opacity));
        if (useGradLoc) gl.uniform1i(useGradLoc, useGrad);

        gl.drawArrays(gl.TRIANGLES, 0, 6);
    }

    drawCircle(x, y, radius, rotation, fillVal, opacity, projection) {
        const gl = this.gl;
        const program = this.circleProgram;
        
        this.bindQuadBuffers(program);

        // Draw a bounding square for the circle
        const diameter = radius * 2;
        const modelMatrix = this.getTransformationMatrix(x, y, rotation, diameter, diameter);
        const mvp = this.multiplyMatrices(projection, modelMatrix);

        // Resolve Solid vs Gradient
        let useGrad = 0;
        let color1 = fillVal || '#ffffff';
        let color2 = '#ffffff';
        if (fillVal && typeof fillVal === 'object' && fillVal.stops && fillVal.stops.length > 0) {
            color1 = fillVal.stops[0].color;
            color2 = fillVal.stops[fillVal.stops.length - 1].color;
            useGrad = fillVal.type === 'radial' ? 2 : 1;
        }

        // Set Uniforms
        gl.uniformMatrix3fv(gl.getUniformLocation(program, "u_matrix"), false, mvp);
        gl.uniform4fv(gl.getUniformLocation(program, "u_color"), this.hexToRgba(color1, opacity));

        const color2Loc = gl.getUniformLocation(program, "u_color2");
        const useGradLoc = gl.getUniformLocation(program, "u_useGradient");
        if (color2Loc) gl.uniform4fv(color2Loc, this.hexToRgba(color2, opacity));
        if (useGradLoc) gl.uniform1i(useGradLoc, useGrad);

        gl.drawArrays(gl.TRIANGLES, 0, 6);
    }

    drawShaderObject(obj, currentFrame, totalFrames, time, projection) {
        const gl = this.gl;
        
        // Retrieve or compile custom shader program
        let program = this.shaderCache.get(obj.id);
        if (!program || obj._needsRecompile) {
            try {
                program = this.createProgram(this.vsSource, obj.fragmentShader);
                this.shaderCache.set(obj.id, program);
                obj._needsRecompile = false;
                
                // Clear errors if successful
                const errConsole = document.getElementById("shader-error-console");
                if (errConsole) errConsole.innerText = "";
            } catch (err) {
                // Compile failure: output compilation logs to properties sidebar
                const errConsole = document.getElementById("shader-error-console");
                if (errConsole) errConsole.innerText = `GLSL Shader Error:\n${err.message}`;
                // Fall back to color program if compile fails
                program = this.colorProgram;
            }
        }

        this.bindQuadBuffers(program);

        const modelMatrix = this.getTransformationMatrix(obj.x, obj.y, obj.rotation ?? 0, obj.width, obj.height);
        const mvp = this.multiplyMatrices(projection, modelMatrix);

        // Standard uniforms
        gl.uniformMatrix3fv(gl.getUniformLocation(program, "u_matrix"), false, mvp);
        
        const timeLoc = gl.getUniformLocation(program, "u_time");
        if (timeLoc) gl.uniform1f(timeLoc, time);

        const resLoc = gl.getUniformLocation(program, "u_resolution");
        if (resLoc) gl.uniform2f(resLoc, obj.width, obj.height);

        const opacityLoc = gl.getUniformLocation(program, "u_opacity");
        if (opacityLoc) gl.uniform1f(opacityLoc, obj.opacity ?? 1.0);

        // Pass shape properties as custom uniforms if standard uniforms are compiled
        const colorLoc = gl.getUniformLocation(program, "u_color");
        if (colorLoc) gl.uniform4fv(colorLoc, this.hexToRgba(obj.fill || "#ffffff", obj.opacity ?? 1.0));

        gl.drawArrays(gl.TRIANGLES, 0, 6);
    }

    // Text texture mapping: creates offscreen 2D canvas, draws text, and binds as WebGL texture
    drawText(x, y, textStr, size, font, colorHex, opacity, projection) {
        const gl = this.gl;
        const program = this.textureProgram;
        
        if (!textStr || textStr.trim() === '') return;

        // Generate texture offscreen
        const textTex = this.createTextTexture(textStr, size, font, colorHex);
        if (!textTex) return;

        this.bindQuadBuffers(program);

        // Text matrix
        const modelMatrix = this.getTransformationMatrix(x, y, 0, textTex.width, textTex.height);
        const mvp = this.multiplyMatrices(projection, modelMatrix);

        // Uniforms
        gl.uniformMatrix3fv(gl.getUniformLocation(program, "u_matrix"), false, mvp);
        gl.uniform1f(gl.getUniformLocation(program, "u_opacity"), opacity);

        // Bind Texture
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, textTex.texture);
        gl.uniform1i(gl.getUniformLocation(program, "u_texture"), 0);

        gl.drawArrays(gl.TRIANGLES, 0, 6);

        // Clean up temporary texture
        gl.deleteTexture(textTex.texture);
    }

    drawImage(x, y, width, height, rotation, imgElement, opacity, projection) {
        const gl = this.gl;
        const program = this.textureProgram;
        if (!imgElement || !imgElement.complete) return;

        const texture = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, texture);
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, imgElement);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

        this.bindQuadBuffers(program);
        const modelMatrix = this.getTransformationMatrix(x, y, rotation, width, height);
        const mvp = this.multiplyMatrices(projection, modelMatrix);

        gl.uniformMatrix3fv(gl.getUniformLocation(program, "u_matrix"), false, mvp);
        gl.uniform1f(gl.getUniformLocation(program, "u_opacity"), opacity);

        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, texture);
        gl.uniform1i(gl.getUniformLocation(program, "u_texture"), 0);

        gl.drawArrays(gl.TRIANGLES, 0, 6);
        gl.deleteTexture(texture);
    }

    createTextTexture(text, size, font, color) {
        const canvas2d = document.createElement('canvas');
        const ctx2d = canvas2d.getContext('2d');
        ctx2d.font = `${size}px ${font || "Roboto"}`;
        
        // Measure text size
        const metrics = ctx2d.measureText(text);
        const textWidth = Math.ceil(metrics.width) + 10;
        const textHeight = Math.ceil(size * 1.3);

        if (textWidth <= 0 || textHeight <= 0) return null;

        canvas2d.width = textWidth;
        canvas2d.height = textHeight;

        // Redraw on properly sized canvas
        ctx2d.font = `${size}px ${font || "Roboto"}`;
        
        if (color && typeof color === 'object' && color.stops && color.stops.length > 0) {
            const grad = ctx2d.createLinearGradient(0, 0, 0, textHeight);
            color.stops.forEach(stop => {
                grad.addColorStop(stop.offset, stop.color);
            });
            ctx2d.fillStyle = grad;
        } else {
            ctx2d.fillStyle = color || "#ffffff";
        }
        
        ctx2d.textBaseline = "middle";
        ctx2d.fillText(text, 5, textHeight / 2);

        const gl = this.gl;
        const texture = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, texture);

        // Upload pixel data
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, canvas2d);
        
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

        return {
            texture,
            width: textWidth,
            height: textHeight
        };
    }

    // --- Shader Sources ---

    get vsSource() {
        return `
            attribute vec2 a_position;
            attribute vec2 a_texCoord;
            varying vec2 v_texCoord;
            uniform mat3 u_matrix;
            void main() {
                gl_Position = vec4((u_matrix * vec3(a_position, 1.0)).xy, 0.0, 1.0);
                v_texCoord = a_texCoord;
            }
        `;
    }

    get fsColorSource() {
        return `
            precision mediump float;
            uniform vec4 u_color;
            uniform vec4 u_color2;
            uniform int u_useGradient;
            varying vec2 v_texCoord;
            void main() {
                vec4 col = u_color;
                if (u_useGradient == 1) {
                    col = mix(u_color, u_color2, v_texCoord.y);
                } else if (u_useGradient == 2) {
                    col = mix(u_color, u_color2, clamp(distance(v_texCoord, vec2(0.5)) * 2.0, 0.0, 1.0));
                }
                gl_FragColor = col;
            }
        `;
    }

    get fsCircleSource() {
        return `
            precision mediump float;
            uniform vec4 u_color;
            uniform vec4 u_color2;
            uniform int u_useGradient;
            varying vec2 v_texCoord;
            void main() {
                // Compute distance from center of quad (0.5, 0.5)
                vec2 center = vec2(0.5, 0.5);
                float dist = distance(v_texCoord, center);
                
                // Perfect anti-aliasing edge
                float alpha = smoothstep(0.5, 0.49, dist);
                if (alpha <= 0.0) {
                    discard;
                }
                vec4 col = u_color;
                if (u_useGradient == 1) {
                    col = mix(u_color, u_color2, v_texCoord.y);
                } else if (u_useGradient == 2) {
                    col = mix(u_color, u_color2, clamp(dist * 2.0, 0.0, 1.0));
                }
                gl_FragColor = vec4(col.rgb, col.a * alpha);
            }
        `;
    }

    get fsTextureSource() {
        return `
            precision mediump float;
            uniform sampler2D u_texture;
            uniform float u_opacity;
            varying vec2 v_texCoord;
            void main() {
                vec4 texColor = texture2D(u_texture, v_texCoord);
                gl_FragColor = vec4(texColor.rgb, texColor.a * u_opacity);
            }
        `;
    }

    // --- Post Processing Pipeline (Full Screen Shader Effects) ---

    get vsPostSource() {
        return `
            attribute vec2 a_position;
            attribute vec2 a_texCoord;
            varying vec2 v_texCoord;
            void main() {
                gl_Position = vec4(a_position * 2.0, 0.0, 1.0);
                v_texCoord = a_texCoord;
            }
        `;
    }

    get fsPostSource() {
        return `
            precision mediump float;
            uniform sampler2D u_texture;
            uniform float u_time;
            uniform vec2 u_resolution;
            varying vec2 v_texCoord;

            // Simple noise function
            float random(vec2 uv) {
                return fract(sin(dot(uv.xy, vec2(12.9898, 78.233))) * 43758.5453123);
            }

            void main() {
                vec2 uv = v_texCoord;
                
                // 1. Chromatic Aberration
                float amount = 0.003;
                vec4 cr = texture2D(u_texture, uv + vec2(amount, 0.0));
                vec4 cg = texture2D(u_texture, uv);
                vec4 cb = texture2D(u_texture, uv - vec2(amount, 0.0));
                vec4 color = vec4(cr.r, cg.g, cb.b, cg.a);

                // 2. Vignette
                vec2 dist = uv - vec2(0.5);
                float vignette = 1.0 - dot(dist, dist) * 0.4;
                color.rgb *= vignette;

                // 3. Subtle Film Grain
                float grain = (random(uv + vec2(u_time)) - 0.5) * 0.04;
                color.rgb += vec3(grain);

                gl_FragColor = color;
            }
        `;
    }

    renderToFramebuffer(renderFn) {
        const gl = this.gl;
        
        // Bind FBO and set viewport to matching size
        gl.bindFramebuffer(gl.FRAMEBUFFER, this.framebuffer);
        gl.viewport(0, 0, this.canvas.width, this.canvas.height);
        
        // Render
        renderFn();

        // Unbind FBO to render to screen next
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    }

    renderPostEffects(time) {
        const gl = this.gl;
        
        gl.viewport(0, 0, this.canvas.width, this.canvas.height);
        gl.clearColor(0.0, 0.0, 0.0, 1.0);
        gl.clear(gl.COLOR_BUFFER_BIT);

        gl.useProgram(this.postProgram);

        // Bind quad vertices
        gl.bindBuffer(gl.ARRAY_BUFFER, this.quadBuffer);
        const posLoc = gl.getAttribLocation(this.postProgram, "a_position");
        const texLoc = gl.getAttribLocation(this.postProgram, "a_texCoord");

        if (posLoc >= 0) {
            gl.enableVertexAttribArray(posLoc);
            gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 16, 0);
        }

        if (texLoc >= 0) {
            gl.enableVertexAttribArray(texLoc);
            gl.vertexAttribPointer(texLoc, 2, gl.FLOAT, false, 16, 8);
        }

        // Bind Framebuffer texture
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, this.targetTexture);
        gl.uniform1i(gl.getUniformLocation(this.postProgram, "u_texture"), 0);

        // Uniforms
        gl.uniform1f(gl.getUniformLocation(this.postProgram, "u_time"), time);
        gl.uniform2f(gl.getUniformLocation(this.postProgram, "u_resolution"), this.canvas.width, this.canvas.height);

        gl.drawArrays(gl.TRIANGLES, 0, 6);
    }

    drawOutline(x, y, width, height, rotation, colorHex, projection) {
        const thickness = 2;
        const handleSize = 8;

        // Draw bounding box borders using thin filled rectangles
        this.drawRect(x, y - height / 2, width, thickness, rotation, colorHex, 0.8, projection); // Top
        this.drawRect(x, y + height / 2, width, thickness, rotation, colorHex, 0.8, projection); // Bottom
        this.drawRect(x - width / 2, y, thickness, height, rotation, colorHex, 0.8, projection); // Left
        this.drawRect(x + width / 2, y, thickness, height, rotation, colorHex, 0.8, projection); // Right

        // Draw corner handles (white outer borders, blue inner squares)
        const corners = [
            [-width / 2, -height / 2], // Top-Left
            [width / 2, -height / 2],  // Top-Right
            [-width / 2, height / 2],  // Bottom-Left
            [width / 2, height / 2]    // Bottom-Right
        ];

        corners.forEach(([cx, cy]) => {
            // Apply rotation offset to corners
            const rad = rotation * Math.PI / 180;
            const rx = cx * Math.cos(rad) - cy * Math.sin(rad);
            const ry = cx * Math.sin(rad) + cy * Math.cos(rad);

            this.drawRect(x + rx, y + ry, handleSize, handleSize, rotation, "#ffffff", 1.0, projection);
            this.drawRect(x + rx, y + ry, handleSize - 2, handleSize - 2, rotation, colorHex, 1.0, projection);
        });
    }
}

window.WebGLRenderer = WebGLRenderer;
