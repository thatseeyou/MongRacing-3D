import { BALANCE, COURSE_IDS, type CourseId } from '@mong-racing/shared';
import { Keyboard, type Axis } from '../input/keyboard';
import type { Session } from '../net/session';
import { loadRealisticAssets, type RealisticAssets } from '../render/realistic-assets';
import { DreamScene } from '../render/dream-scene';
import { audio } from '../audio/mixer';
import { preferences, renderResolution } from '../settings/preferences';
import { sampleFrame, type Hud } from './frame';
import { Prediction } from './prediction';
import { visualFrame } from './visuals';

export type ViewportProps = {
  session: Session; settings: boolean; onSettings: () => void;
  onReady: (ready: boolean) => void; onFailure: (failed: boolean) => void; onHud: (hud: Hud) => void;
};

const low = () => preferences.get().quality === 'low';
// Before joining a room the backdrop shows the first course.
const courseOf = (session: Session): CourseId => session.getView().room?.courseId ?? COURSE_IDS[0];

export class ViewportRuntime {
  private scene: DreamScene | null = null;
  private prediction = new Prediction();
  private keyboard: Keyboard;
  private frameId = 0;
  private last = 0;
  private idleDt = 0;
  private hudAt = 0;
  private blocked = true;
  private lost = false;
  private raceId = '';
  private phase = '';
  private countdown = 0;
  private quality = low();
  private realistic = false;
  private assets?: Promise<RealisticAssets>;
  private cleanup: (() => void)[] = [];

  constructor(private props: () => ViewportProps, private loading: (active: boolean) => void) {
    this.keyboard = new Keyboard({
      neutral: () => this.sendInput(0, 0),
      toggleSettings: () => this.props().onSettings(),
      useItem: () => { void this.props().session.useItem(); },
      // Send the jump right away instead of waiting for the next 20Hz input tick.
      jump: () => { if (!this.blocked) this.sendInput(this.keyboard.axis, this.keyboard.throttle, true); },
    });
    this.keyboard.setBlocked(true);
  }

  init(host: HTMLElement) {
    const scene = this.scene = new DreamScene(host, this.quality, courseOf(this.props().session));
    const resize = () => scene.resize(host.clientWidth, host.clientHeight, renderResolution(host.clientWidth, host.clientHeight));
    const observer = new ResizeObserver(resize);
    observer.observe(host);
    resize();
    const input = setInterval(() => this.blocked ? this.sendInput(0, 0) : this.sendInput(this.keyboard.axis, this.keyboard.throttle), 1000 / BALANCE.network.inputHz);
    const effects = this.props().session.subscribeEffects(event => { scene.event(event); audio.event(event, this.props().session.memberId); });
    const apply = () => {
      this.applyQuality(resize);
      const { realistic, reducedMotion } = preferences.get();
      scene.setReducedMotion(reducedMotion);
      if (realistic !== this.realistic) void this.applyRealism(realistic);
    };
    apply();
    const unsubscribe = preferences.subscribe(apply);
    scene.canvas.addEventListener('webglcontextlost', this.contextLost);
    scene.canvas.addEventListener('webglcontextrestored', this.contextRestored);
    this.cleanup.push(() => observer.disconnect(), () => clearInterval(input), effects, unsubscribe);
    this.frameId = requestAnimationFrame(this.loop);
    this.props().onFailure(false);
    this.props().onReady(true);
  }

  private async applyRealism(enabled: boolean) {
    this.realistic = enabled;
    this.loading(enabled);
    if (!enabled) {
      this.scene?.setRealism(null);
      return;
    }
    try {
      const assets = await (this.assets ??= loadRealisticAssets());
      if (this.realistic) this.scene?.setRealism(assets);
    } catch {
      this.assets = undefined;
      if (!this.realistic || !this.scene) return;
      preferences.set({ realistic: false });
      this.props().session.report(new Error('실사 3D를 불러오지 못해 기본 화면으로 돌아왔어요.'));
    } finally {
      if (this.scene) this.loading(false);
    }
  }

  private applyQuality(resize: () => void) {
    if (low() === this.quality) return;
    this.quality = low();
    this.scene?.setQuality(this.quality);
    this.scene?.rebuildScenery(this.quality);
    resize();
  }

  private sendInput(axis: Axis, throttle: Axis, jump = false) { this.prediction.record(this.props().session.input(axis, throttle, jump), axis); }

  private loop = (now: number) => {
    this.frameId = requestAnimationFrame(this.loop);
    const dt = Math.min(0.05, (now - (this.last || now)) / 1000);
    this.last = now;
    const phase = this.props().session.getView().room?.phase ?? '';
    const live = phase === 'RACING' || phase === 'COUNTDOWN';
    this.idleDt += dt;
    // Menus render at ~30fps to save power; racing renders every display frame.
    if (!live && this.idleDt < 1 / 32) return;
    this.tick(live ? dt : Math.min(0.05, this.idleDt));
    this.idleDt = 0;
  };

  private tick(dt: number) {
    const props = this.props(), session = props.session, view = session.getView();
    const blocked = props.settings || this.lost || view.connection !== 'connected' || view.room?.phase !== 'RACING'
      || !session.snapshot?.players.some(p => p.memberId === session.memberId && p.status === 'ACTIVE');
    if (blocked !== this.blocked) { this.blocked = blocked; this.keyboard.setBlocked(blocked); }
    const hud = sampleFrame(session, this.prediction, blocked ? 0 : this.keyboard.axis, dt);
    this.track(view.room?.raceContext?.raceId ?? '', view.room?.phase ?? '', hud.countdown);
    this.scene?.setCourse(courseOf(session));
    if (!this.lost) this.scene?.frame(visualFrame(session, hud), dt);
    const driving = this.phase === 'RACING' && !hud.spectating && !document.hidden;
    const self = driving && view.connection === 'connected' ? hud.standings.find(p => p.memberId === session.memberId) : undefined;
    audio.drive(self ? { vehicle: self.vehicleId, speed: self.vS / BALANCE.movement.baseSpeedMps,
      airborne: self.airUntilTick > (session.snapshot?.tick ?? 0) } : null);
    if (performance.now() - this.hudAt >= 66) { this.hudAt = performance.now(); props.onHud(hud); }
  }

  private track(raceId: string, phase: string, countdown: number) {
    if (raceId !== this.raceId) { this.raceId = raceId; this.scene?.reset(); }
    if (phase === 'COUNTDOWN' && countdown !== this.countdown && countdown > 0) audio.play('beep');
    this.countdown = countdown;
    if (phase === this.phase) return;
    if (phase === 'RACING' && this.phase === 'COUNTDOWN') audio.play('go');
    this.phase = phase;
    audio.phase(phase);
  }

  private contextLost = (event: Event) => {
    event.preventDefault();
    this.lost = true;
    this.keyboard.clear();
    this.props().onFailure(true); this.props().onReady(false);
    this.props().session.report(new Error('WebGL 그래픽 연결을 복구하고 있어요. 서버 주행은 계속됩니다.'));
  };

  private contextRestored = () => {
    this.lost = false;
    this.props().session.resync();
    this.props().onFailure(false); this.props().onReady(true);
    this.props().session.clearError();
  };

  destroy() {
    cancelAnimationFrame(this.frameId);
    this.cleanup.forEach(fn => fn());
    this.keyboard.destroy();
    audio.drive(null);
    this.scene?.canvas.removeEventListener('webglcontextlost', this.contextLost);
    this.scene?.canvas.removeEventListener('webglcontextrestored', this.contextRestored);
    this.scene?.dispose();
    this.scene = null;
    void this.assets?.then(assets => assets.dispose(), () => {});
  }
}
