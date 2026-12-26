// Multi-touch pointer controller for StrikeGrid Arena.
// Tracks independent pointerIds for left movement stick, right look/aim surface,
// fire button, and ADS button so players can strafe, sprint, aim, ADS, and fire
// simultaneously without pointers ever cancelling or blocking each other.

export interface TouchMoveState {
  pointerId: number | null;
  originX: number;
  originY: number;
  knobX: number;
  knobY: number;
  moveX: number;
  moveY: number;
  sprinting: boolean;
}

export interface MultiTouchSnapshot {
  moveX: number;
  moveY: number;
  knobX: number;
  knobY: number;
  sprinting: boolean;
  firing: boolean;
  ads: boolean;
  movePointerId: number | null;
  lookPointerId: number | null;
  firePointerId: number | null;
  adsPointerId: number | null;
}

export interface MultiTouchOptions {
  maxRadius?: number;
  sprintThreshold?: number;
  deadzone?: number;
  adsMode?: "toggle" | "hold";
}

export class MultiTouchController {
  private readonly maxRadius: number;
  private readonly sprintThreshold: number;
  private readonly deadzone: number;
  private readonly adsMode: "toggle" | "hold";

  private move: TouchMoveState = {
    pointerId: null,
    originX: 0,
    originY: 0,
    knobX: 0,
    knobY: 0,
    moveX: 0,
    moveY: 0,
    sprinting: false,
  };

  private lookPointerId: number | null = null;
  private lookLastX = 0;
  private lookLastY = 0;

  private firePointerId: number | null = null;
  private firing = false;

  private adsPointerId: number | null = null;
  private ads = false;

  constructor(opts: MultiTouchOptions = {}) {
    this.maxRadius = opts.maxRadius ?? 42;
    this.sprintThreshold = opts.sprintThreshold ?? 0.85;
    this.deadzone = opts.deadzone ?? 0.08;
    this.adsMode = opts.adsMode ?? "toggle";
  }

  public getSnapshot(): MultiTouchSnapshot {
    return {
      moveX: this.move.moveX,
      moveY: this.move.moveY,
      knobX: this.move.knobX,
      knobY: this.move.knobY,
      sprinting: this.move.sprinting,
      firing: this.firing,
      ads: this.ads,
      movePointerId: this.move.pointerId,
      lookPointerId: this.lookPointerId,
      firePointerId: this.firePointerId,
      adsPointerId: this.adsPointerId,
    };
  }

  // --- Left Movement Thumbstick ---
  public onMoveDown(pointerId: number, clientX: number, clientY: number): boolean {
    if (this.move.pointerId !== null) return false;
    this.move.pointerId = pointerId;
    this.move.originX = clientX;
    this.move.originY = clientY;
    this.move.knobX = 0;
    this.move.knobY = 0;
    this.move.moveX = 0;
    this.move.moveY = 0;
    this.move.sprinting = false;
    return true;
  }

  public onMoveMove(pointerId: number, clientX: number, clientY: number): boolean {
    if (this.move.pointerId !== pointerId) return false;
    const rawDx = clientX - this.move.originX;
    const rawDy = clientY - this.move.originY;
    const dist = Math.hypot(rawDx, rawDy);
    const clampedDist = Math.min(dist, this.maxRadius);
    const scale = dist > 1e-4 ? clampedDist / dist : 0;

    const knobX = rawDx * scale;
    const knobY = rawDy * scale;
    const normX = knobX / this.maxRadius;
    const normY = knobY / this.maxRadius;
    const mag = Math.hypot(normX, normY);

    this.move.knobX = knobX;
    this.move.knobY = knobY;
    if (mag < this.deadzone) {
      this.move.moveX = 0;
      this.move.moveY = 0;
      this.move.sprinting = false;
    } else {
      this.move.moveX = Math.max(-1, Math.min(1, normX));
      this.move.moveY = Math.max(-1, Math.min(1, normY));
      // Sprint when pushing forward near outer rim (still allows full diagonal strafe!)
      this.move.sprinting = mag >= this.sprintThreshold && normY <= -0.35;
    }
    return true;
  }

  public onMoveUp(pointerId: number): boolean {
    if (this.move.pointerId !== pointerId) return false;
    this.move.pointerId = null;
    this.move.knobX = 0;
    this.move.knobY = 0;
    this.move.moveX = 0;
    this.move.moveY = 0;
    this.move.sprinting = false;
    return true;
  }

  // --- Right Look / Aim Zone ---
  public onLookDown(pointerId: number, clientX: number, clientY: number): boolean {
    if (this.lookPointerId !== null) return false;
    if (pointerId === this.move.pointerId || pointerId === this.firePointerId || pointerId === this.adsPointerId) {
      return false;
    }
    this.lookPointerId = pointerId;
    this.lookLastX = clientX;
    this.lookLastY = clientY;
    return true;
  }

  public onLookMove(pointerId: number, clientX: number, clientY: number): { dx: number; dy: number } | null {
    if (this.lookPointerId !== pointerId) return null;
    const dx = clientX - this.lookLastX;
    const dy = clientY - this.lookLastY;
    this.lookLastX = clientX;
    this.lookLastY = clientY;
    return { dx, dy };
  }

  public onLookUp(pointerId: number): boolean {
    if (this.lookPointerId !== pointerId) return false;
    this.lookPointerId = null;
    return true;
  }

  // --- Fire Button ---
  public onFireDown(pointerId: number): boolean {
    if (this.firePointerId !== null) return false;
    if (pointerId === this.move.pointerId) return false;
    this.firePointerId = pointerId;
    this.firing = true;
    return true;
  }

  public onFireUp(pointerId: number): boolean {
    if (this.firePointerId !== pointerId) return false;
    this.firePointerId = null;
    this.firing = false;
    return true;
  }

  // --- ADS Button ---
  public onAdsDown(pointerId: number): boolean {
    if (pointerId === this.move.pointerId) return false;
    if (this.adsMode === "toggle") {
      this.adsPointerId = pointerId;
      this.ads = !this.ads;
      return true;
    }
    if (this.adsPointerId !== null) return false;
    this.adsPointerId = pointerId;
    this.ads = true;
    return true;
  }

  public onAdsUp(pointerId: number): boolean {
    if (this.adsPointerId !== pointerId) return false;
    this.adsPointerId = null;
    if (this.adsMode === "hold") {
      this.ads = false;
    }
    return true;
  }

  public setAds(active: boolean): void {
    this.ads = active;
  }

  // Release whichever channel owns this pointerId without touching any other active pointer
  public releasePointer(pointerId: number): void {
    this.onMoveUp(pointerId);
    this.onLookUp(pointerId);
    this.onFireUp(pointerId);
    this.onAdsUp(pointerId);
  }

  public reset(): void {
    this.move = {
      pointerId: null,
      originX: 0,
      originY: 0,
      knobX: 0,
      knobY: 0,
      moveX: 0,
      moveY: 0,
      sprinting: false,
    };
    this.lookPointerId = null;
    this.firePointerId = null;
    this.firing = false;
    this.adsPointerId = null;
    this.ads = false;
  }
}
