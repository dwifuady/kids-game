export interface InputState {
  moveX: number; // -1 (left) to +1 (right)
  moveZ: number; // -1 (forward) to +1 (backward)
  jumpPressed: boolean;
  cameraYawDelta: number;
  cameraPitchDelta: number;
  cameraZoomDelta: number;
}

export class InputManager {
  private readonly keys = new Set<string>();
  private joyX = 0;
  private joyZ = 0;
  private jumpQueued = false;
  private cameraYawDelta = 0;
  private cameraPitchDelta = 0;
  private cameraZoomDelta = 0;

  private activeJoyPointerId: number | null = null;
  private joyOriginX = 0;
  private joyOriginY = 0;
  private readonly joyMaxRadius = 46;

  private readonly camPointers = new Map<number, { x: number; y: number }>();
  private lastPinchDist: number | null = null;

  private joyKnobEl: HTMLElement | null = null;
  private onAnyInteraction?: () => void;
  private onDanceRequested?: () => void;

  constructor(callbacks?: { onAnyInteraction?: () => void; onDanceRequested?: () => void }) {
    this.onAnyInteraction = callbacks?.onAnyInteraction;
    this.onDanceRequested = callbacks?.onDanceRequested;
    this.bindKeyboard();
  }

  private bindKeyboard(): void {
    window.addEventListener('keydown', (e) => {
      this.onAnyInteraction?.();
      const code = e.code;
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) {
        e.preventDefault();
      }
      if (code === 'Space' && !this.keys.has('Space')) {
        this.jumpQueued = true;
      }
      if (code === 'KeyE' && !this.keys.has('KeyE')) {
        this.onDanceRequested?.();
      }
      this.keys.add(code);
    });

    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
    });

    window.addEventListener('blur', () => {
      this.keys.clear();
      this.joyX = 0;
      this.joyZ = 0;
      this.camPointers.clear();
      this.lastPinchDist = null;
    });
  }

  public bindTouchControls(
    joystickZone: HTMLElement,
    joystickKnob: HTMLElement,
    jumpButton: HTMLElement,
    canvasEl: HTMLElement,
  ): void {
    this.joyKnobEl = joystickKnob;
    canvasEl.style.touchAction = 'none';

    const resetJoy = () => {
      this.activeJoyPointerId = null;
      this.joyX = 0;
      this.joyZ = 0;
      if (this.joyKnobEl) {
        this.joyKnobEl.style.transform = 'translate(0px, 0px)';
      }
    };

    joystickZone.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      this.onAnyInteraction?.();
      joystickZone.setPointerCapture(e.pointerId);
      this.activeJoyPointerId = e.pointerId;
      const rect = joystickZone.getBoundingClientRect();
      this.joyOriginX = rect.left + rect.width / 2;
      this.joyOriginY = rect.top + rect.height / 2;
      this.updateJoyFromPointer(e.clientX, e.clientY);
    });

    joystickZone.addEventListener('pointermove', (e) => {
      if (e.pointerId !== this.activeJoyPointerId) return;
      this.updateJoyFromPointer(e.clientX, e.clientY);
    });

    joystickZone.addEventListener('pointerup', (e) => {
      if (e.pointerId === this.activeJoyPointerId) resetJoy();
    });
    joystickZone.addEventListener('pointercancel', (e) => {
      if (e.pointerId === this.activeJoyPointerId) resetJoy();
    });

    jumpButton.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      this.onAnyInteraction?.();
      this.jumpQueued = true;
      jumpButton.classList.add('pressed');
    });
    const releaseJump = () => jumpButton.classList.remove('pressed');
    jumpButton.addEventListener('pointerup', releaseJump);
    jumpButton.addEventListener('pointerleave', releaseJump);
    jumpButton.addEventListener('pointercancel', releaseJump);

    // Full 360° Roblox-style orbit camera via touch drag or mouse drag on the 3D canvas
    // Supports simultaneous multi-touch (left thumb on joystick, right thumb rotating camera!)
    // plus 2-finger pinch zoom on mobile and scroll-wheel zoom on desktop.
    const getPinchDistance = (): number | null => {
      if (this.camPointers.size < 2) return null;
      const [p1, p2] = Array.from(this.camPointers.values());
      return Math.hypot(p2.x - p1.x, p2.y - p1.y);
    };

    canvasEl.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      this.onAnyInteraction?.();
      if (e.pointerId === this.activeJoyPointerId) return;
      try {
        canvasEl.setPointerCapture(e.pointerId);
      } catch {
        // Ignore if capture is unsupported
      }
      this.camPointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      this.lastPinchDist = getPinchDistance();
    });

    canvasEl.addEventListener('pointermove', (e) => {
      const prev = this.camPointers.get(e.pointerId);
      if (!prev) return;
      e.preventDefault();

      const dx = e.clientX - prev.x;
      const dy = e.clientY - prev.y;
      prev.x = e.clientX;
      prev.y = e.clientY;

      if (this.camPointers.size === 1) {
        this.cameraYawDelta -= dx * 0.0085;
        this.cameraPitchDelta += dy * 0.0065;
      } else if (this.camPointers.size >= 2) {
        const dist = getPinchDistance();
        if (dist !== null && this.lastPinchDist !== null) {
          this.cameraZoomDelta -= (dist - this.lastPinchDist) * 0.03;
        }
        this.lastPinchDist = dist;
      }
    });

    const releaseCamPointer = (e: PointerEvent) => {
      if (!this.camPointers.has(e.pointerId)) return;
      this.camPointers.delete(e.pointerId);
      this.lastPinchDist = getPinchDistance();
    };

    canvasEl.addEventListener('pointerup', releaseCamPointer);
    canvasEl.addEventListener('pointercancel', releaseCamPointer);
    canvasEl.addEventListener('lostpointercapture', releaseCamPointer);

    canvasEl.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault();
        this.cameraZoomDelta += Math.sign(e.deltaY) * 0.8;
      },
      { passive: false },
    );
  }

  private updateJoyFromPointer(clientX: number, clientY: number): void {
    const dx = clientX - this.joyOriginX;
    const dy = clientY - this.joyOriginY;
    const dist = Math.hypot(dx, dy);
    const clamped = Math.min(dist, this.joyMaxRadius);
    const angle = Math.atan2(dy, dx);
    const nx = dist > 6 ? (Math.cos(angle) * clamped) / this.joyMaxRadius : 0;
    const ny = dist > 6 ? (Math.sin(angle) * clamped) / this.joyMaxRadius : 0;

    this.joyX = nx;
    this.joyZ = ny;

    if (this.joyKnobEl) {
      this.joyKnobEl.style.transform = `translate(${nx * this.joyMaxRadius}px, ${ny * this.joyMaxRadius}px)`;
    }
  }

  public queueJump(): void {
    this.jumpQueued = true;
  }

  public sample(): InputState {
    let moveX = this.joyX;
    let moveZ = this.joyZ;

    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) moveX -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) moveX += 1;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) moveZ -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) moveZ += 1;

    const len = Math.hypot(moveX, moveZ);
    if (len > 1) {
      moveX /= len;
      moveZ /= len;
    }

    const state: InputState = {
      moveX,
      moveZ,
      jumpPressed: this.jumpQueued,
      cameraYawDelta: this.cameraYawDelta,
      cameraPitchDelta: this.cameraPitchDelta,
      cameraZoomDelta: this.cameraZoomDelta,
    };

    this.jumpQueued = false;
    this.cameraYawDelta = 0;
    this.cameraPitchDelta = 0;
    this.cameraZoomDelta = 0;
    return state;
  }
}
