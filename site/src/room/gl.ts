/** A thin layer over WebGL 2: programs with their uniforms, meshes, textures and render targets. */

export type UniformValue = number | Iterable<number> | WebGLTexture;

export interface Program {
  readonly program: WebGLProgram;
  readonly uniforms: Map<string, { location: WebGLUniformLocation; type: number }>;
}

export interface Mesh {
  readonly array: WebGLVertexArrayObject;
  readonly count: number;
}

export interface Target {
  readonly frame: WebGLFramebuffer;
  readonly texture: WebGLTexture;
  readonly width: number;
  readonly height: number;
}

export class Gl {
  readonly ctx: WebGL2RenderingContext;
  private used: Program | null = null;

  constructor(canvas: HTMLCanvasElement) {
    const ctx = canvas.getContext('webgl2', { alpha: false, antialias: false, powerPreference: 'high-performance' });
    if (!ctx) throw new Error('WebGL 2 is not available');
    this.ctx = ctx;
  }

  program(vertex: string, fragment: string): Program {
    const gl = this.ctx;
    const program = gl.createProgram();
    for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const) {
      const shader = gl.createShader(type)!;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader) ?? 'Shader');
      gl.attachShader(program, shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program) ?? 'Program');
    const uniforms: Program['uniforms'] = new Map();
    const count = gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS) as number;
    for (let i = 0; i < count; i++) {
      const { name, type } = gl.getActiveUniform(program, i)!;
      uniforms.set(name, { location: gl.getUniformLocation(program, name)!, type });
    }
    return { program, uniforms };
  }

  use(program: Program, values: Record<string, UniformValue>): void {
    this.ctx.useProgram(program.program);
    this.used = program;
    this.set(values);
  }

  /**
   * Set uniforms of the program in use. Names it doesn't have are ignored, so
   * all programs can be given the same basics. Textures take units in the order
   * they are listed here.
   */
  set(values: Record<string, UniformValue>): void {
    const gl = this.ctx;
    let unit = 0;
    for (const [name, value] of Object.entries(values)) {
      const uniform = this.used?.uniforms.get(name);
      if (!uniform) continue;
      const { location, type } = uniform;
      if (type === gl.SAMPLER_2D) {
        gl.activeTexture(gl.TEXTURE0 + unit);
        gl.bindTexture(gl.TEXTURE_2D, value as WebGLTexture);
        gl.uniform1i(location, unit++);
      } else if (type === gl.FLOAT) gl.uniform1f(location, value as number);
      else if (type === gl.FLOAT_VEC2) gl.uniform2fv(location, value as Iterable<number>);
      else if (type === gl.FLOAT_VEC3) gl.uniform3fv(location, value as Iterable<number>);
      else if (type === gl.FLOAT_VEC4) gl.uniform4fv(location, value as Iterable<number>);
      else if (type === gl.FLOAT_MAT4) gl.uniformMatrix4fv(location, false, value as Iterable<number>);
    }
    gl.activeTexture(gl.TEXTURE0);
  }

  /** `sizes` are the numbers in each attribute. */
  mesh(data: Float32Array<ArrayBuffer>, sizes: readonly number[]): Mesh {
    const gl = this.ctx;
    const array = gl.createVertexArray();
    const floats = sizes.reduce((a, b) => a + b);
    gl.bindVertexArray(array);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    let offset = 0;
    sizes.forEach((size, i) => {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, size, gl.FLOAT, false, floats * 4, offset * 4);
      offset += size;
    });
    return { array, count: data.length / floats };
  }

  draw(mesh: Mesh, mode: number = this.ctx.TRIANGLES): void {
    this.ctx.bindVertexArray(mesh.array);
    this.ctx.drawArrays(mode, 0, mesh.count);
  }

  /** A new texture, left bound. */
  texture(image?: TexImageSource, mipmaps = false): WebGLTexture {
    const gl = this.ctx;
    const texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mipmaps ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
    if (image) {
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
      if (mipmaps) gl.generateMipmap(gl.TEXTURE_2D);
    }
    return texture;
  }

  /** A texture of one colour. */
  plain(...rgba: [number, number, number, number]): WebGLTexture {
    const gl = this.ctx;
    const texture = this.texture();
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(rgba));
    return texture;
  }

  target(width: number, height: number, { depth = false, mipmaps = false } = {}): Target {
    const gl = this.ctx;
    const texture = this.texture(undefined, mipmaps);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    const frame = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
    if (depth) this.renderbuffer(gl.DEPTH_ATTACHMENT, gl.DEPTH_COMPONENT24, width, height, 0);
    return { frame, texture, width, height };
  }

  /** A frame with smooth edges. It has to be copied with `resolve` before it can be read. */
  smoothFrame(width: number, height: number): WebGLFramebuffer {
    const gl = this.ctx;
    const frame = gl.createFramebuffer();
    const samples = Math.min(4, gl.getParameter(gl.MAX_SAMPLES) as number);
    gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
    this.renderbuffer(gl.COLOR_ATTACHMENT0, gl.RGBA8, width, height, samples);
    this.renderbuffer(gl.DEPTH_ATTACHMENT, gl.DEPTH_COMPONENT24, width, height, samples);
    return frame;
  }

  resolve(from: WebGLFramebuffer, to: Target): void {
    const gl = this.ctx;
    const size = [0, 0, to.width, to.height] as const;
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, from);
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, to.frame);
    gl.blitFramebuffer(...size, ...size, gl.COLOR_BUFFER_BIT, gl.NEAREST);
  }

  /** Free a frame with everything attached to it. */
  drop(frame: WebGLFramebuffer): void {
    const gl = this.ctx;
    gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
    for (const point of [gl.COLOR_ATTACHMENT0, gl.DEPTH_ATTACHMENT]) {
      const read = (what: number) => gl.getFramebufferAttachmentParameter(gl.FRAMEBUFFER, point, what) as unknown;
      const type = read(gl.FRAMEBUFFER_ATTACHMENT_OBJECT_TYPE);
      if (type === gl.TEXTURE) gl.deleteTexture(read(gl.FRAMEBUFFER_ATTACHMENT_OBJECT_NAME) as WebGLTexture);
      if (type === gl.RENDERBUFFER) {
        gl.deleteRenderbuffer(read(gl.FRAMEBUFFER_ATTACHMENT_OBJECT_NAME) as WebGLRenderbuffer);
      }
    }
    gl.deleteFramebuffer(frame);
  }

  private renderbuffer(point: number, format: number, width: number, height: number, samples: number): void {
    const gl = this.ctx;
    const buffer = gl.createRenderbuffer();
    gl.bindRenderbuffer(gl.RENDERBUFFER, buffer);
    gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, format, width, height);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, point, gl.RENDERBUFFER, buffer);
  }
}
