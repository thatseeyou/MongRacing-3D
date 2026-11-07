import { useEffect, useRef, useState } from 'react';
import { ViewportRuntime, type ViewportProps } from './runtime';

export function GameViewport(props: ViewportProps) {
  const host = useRef<HTMLDivElement>(null);
  const live = useRef(props);
  live.current = props;
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const runtime = new ViewportRuntime(() => live.current);
    setFailed(false);
    try { runtime.init(host.current!); }
    catch {
      runtime.destroy();
      setFailed(true);
      live.current.onReady(false);
      live.current.onFailure(true);
    }
    return () => runtime.destroy();
  }, [props.session, attempt]);

  return <>
    <div className="stage-host" ref={host} />
    {failed && <div className="graphics-failure glass" role="alert">
      <h2>3D 화면을 열 수 없어요</h2>
      <p>데스크톱 브라우저의 하드웨어 가속(WebGL 2)을 켜고 다시 시도해 주세요.</p>
      <button className="primary" onClick={() => setAttempt(value => value + 1)}>그래픽 다시 시도</button>
    </div>}
  </>;
}
