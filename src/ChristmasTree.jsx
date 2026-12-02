import { useEffect, useRef, useState, useCallback } from "react";
import { createScene } from "./scene.js";
import { createSound } from "./sound.js";

const WISHES = [
  [
    "An lành",
    "Chúc bạn một mùa Giáng sinh an lành, ấm áp bên những người thân yêu.",
  ],
  [
    "Niềm vui",
    "Mong năm mới mang đến cho bạn thật nhiều niềm vui, sức khỏe và bình an.",
  ],
  ["Ước mơ", "Chúc mọi ước mơ của bạn đều lấp lánh như những vì sao đêm nay."],
  [
    "Yêu thương",
    "Gửi đến bạn một chút ấm áp, một chút yêu thương và thật nhiều nụ cười.",
  ],
  [
    "May mắn",
    "Chúc bạn luôn đủ dũng cảm để theo đuổi điều mình yêu, và đủ may mắn để chạm tới nó.",
  ],
];
const NOVA_TEXT = "Chúc mừng giáng sinh em";

const INITIAL = {
  soundOn: false,
  hintGone: false,
  ready: false,
  gift: -1,
  nova: false,
  novaText: false,
};

export default function ChristmasTree({
  density = "Full",
  rotationSpeed = 1,
  cursorTrail = true,
  name = "",
}) {
  const mountRef = useRef(null);
  const trailRef = useRef(null);
  const sceneRef = useRef(null);
  const soundRef = useRef(null);
  const [ui, setUi] = useState(INITIAL);

  // The render loop reads the latest props/state through refs, without restarting the scene.
  const uiRef = useRef(ui);
  uiRef.current = ui;
  const propsRef = useRef({ density, rotationSpeed, cursorTrail });
  propsRef.current = { density, rotationSpeed, cursorTrail };

  const set = useCallback((patch) => {
    uiRef.current = { ...uiRef.current, ...patch };
    setUi((s) => ({ ...s, ...patch }));
  }, []);

  useEffect(() => {
    const sound = createSound(() => uiRef.current.soundOn);
    soundRef.current = sound;
    const scene = createScene(mountRef.current, trailRef.current, {
      props: () => propsRef.current,
      state: () => uiRef.current,
      set,
      novaSound: (p) => sound.nova(p),
    });
    sceneRef.current = scene;
    const readyT = setTimeout(() => set({ ready: true }), 600);
    return () => {
      clearTimeout(readyT);
      scene.dispose();
      sound.dispose();
      sceneRef.current = soundRef.current = null;
    };
  }, [set]);

  const firstDensity = useRef(true);
  useEffect(() => {
    if (firstDensity.current) {
      firstDensity.current = false;
      return;
    }
    sceneRef.current?.buildTree();
  }, [density]);

  const toggleSound = () => {
    const on = !uiRef.current.soundOn;
    set({ soundOn: on });
    on ? soundRef.current?.start() : soundRef.current?.stop();
  };

  const g = ui.gift,
    gi = Math.max(0, g);
  const show = ui.novaText;
  let ci = 0;
  const novaText = name ? `${NOVA_TEXT}, ${name}` : NOVA_TEXT;
  const novaWords = novaText.split(" ").map((w) =>
    Array.from(w).map((ch) => {
      const i = ci++;
      return { ch, i, delay: (show ? i * 0.055 : i * 0.012) + "s" };
    }),
  );

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        overflow: "hidden",
        background:
          "radial-gradient(ellipse 120% 90% at 50% 35%, #0c1838 0%, #060c20 45%, #02040b 100%)",
        fontFamily: "'Be Vietnam Pro',sans-serif",
        color: "#E9D8B4",
        userSelect: "none",
        WebkitUserSelect: "none",
      }}
    >
      <div
        ref={mountRef}
        style={{ position: "absolute", inset: 0, touchAction: "none" }}
      />
      <canvas
        ref={trailRef}
        style={{
          position: "absolute",
          inset: 0,
          width: "100%",
          height: "100%",
          pointerEvents: "none",
        }}
      />

      <header
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          top: "clamp(28px,6.5vh,72px)",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          gap: 10,
          pointerEvents: "none",
          textAlign: "center",
          padding: "0 24px",
          opacity: ui.ready && !ui.nova ? 1 : 0,
          transition: "opacity 2.4s ease",
        }}
      >
        <h1
          style={{
            margin: 0,
            fontFamily: "'Cormorant Garamond',serif",
            fontStyle: "italic",
            fontWeight: 300,
            fontSize: "clamp(30px,4.2vw,52px)",
            letterSpacing: "0.02em",
            lineHeight: 1,
            color: "#F6EBD3",
            textShadow: "0 0 24px rgba(244,200,115,0.35)",
          }}
        >
          Merry Christmas
        </h1>
        <p
          style={{
            margin: 0,
            fontWeight: 300,
            fontSize: 11,
            letterSpacing: "0.38em",
            textTransform: "uppercase",
            color: "#CBB991",
          }}
        >
          A little universe of wishes
        </p>
      </header>

      <div
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          bottom: "clamp(14px,3vh,32px)",
          display: "flex",
          justifyContent: "center",
          pointerEvents: "none",
          opacity: ui.hintGone ? 0 : ui.ready ? 1 : 0,
          transition: "opacity 1.6s ease",
        }}
      >
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            gap: 6,
            textAlign: "center",
            padding: "0 20px",
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 12,
              fontWeight: 300,
              fontSize: 11,
              letterSpacing: "0.3em",
              textTransform: "uppercase",
              color: "#BFAE88",
            }}
          >
            <span
              style={{
                width: 28,
                height: 1,
                background: "linear-gradient(90deg,transparent,#BFAE88)",
              }}
            />
            <span>Drag to explore the magic</span>
            <span
              style={{
                width: 28,
                height: 1,
                background: "linear-gradient(90deg,#BFAE88,transparent)",
              }}
            />
          </div>
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              justifyContent: "center",
              columnGap: 18,
              rowGap: 2,
              fontFamily: "'Cormorant Garamond',serif",
              fontStyle: "italic",
              fontSize: 15,
              color: "#CBB991",
            }}
          >
            <span>Chạm hộp quà để mở lời chúc</span>
            <span>Nhấn giữ ngôi sao để tạo vụ nổ ngân hà</span>
          </div>
        </div>
      </div>

      <div
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          top: "50%",
          transform: "translateY(-50%)",
          display: "flex",
          justifyContent: "center",
          pointerEvents: "none",
          padding: "0 24px",
        }}
      >
        <h2
          style={{
            margin: 0,
            display: "flex",
            flexWrap: "wrap",
            justifyContent: "center",
            columnGap: "0.3em",
            fontFamily: "'Cormorant Garamond',serif",
            fontStyle: "italic",
            fontWeight: 300,
            fontSize: "clamp(36px,5.6vw,78px)",
            lineHeight: 1.15,
            color: "#FFF6E4",
            textAlign: "center",
            textShadow:
              "0 0 18px rgba(255,214,150,0.55),0 0 50px rgba(244,180,90,0.35),0 2px 14px rgba(2,4,11,0.7)",
          }}
        >
          {novaWords.map((chars, wi) => (
            <span
              key={wi}
              style={{ display: "inline-flex", whiteSpace: "nowrap" }}
            >
              {chars.map((c) => (
                <span
                  key={c.i}
                  style={{
                    display: "inline-block",
                    opacity: show ? 1 : 0,
                    transform: show ? "translateY(0)" : "translateY(14px)",
                    filter: show ? "blur(0px)" : "blur(8px)",
                    transition: `opacity 1s ease ${c.delay}, transform 1.2s cubic-bezier(.2,.7,.2,1) ${c.delay}, filter 1s ease ${c.delay}`,
                  }}
                >
                  {c.ch}
                </span>
              ))}
            </span>
          ))}
        </h2>
      </div>

      <div
        style={{
          position: "absolute",
          left: "50%",
          top: "50%",
          width: "min(460px,calc(100% - 40px))",
          transform: `translate(-50%,${g >= 0 ? "-50%" : "-44%"})`,
          opacity: g >= 0 ? 1 : 0,
          pointerEvents: g >= 0 ? "auto" : "none",
          transition: "opacity .9s ease, transform 1s cubic-bezier(.2,.7,.2,1)",
        }}
      >
        <div
          style={{
            position: "relative",
            padding: "34px 36px 28px",
            borderRadius: 20,
            background: "rgba(8,14,34,0.58)",
            border: "1px solid rgba(233,216,180,0.22)",
            backdropFilter: "blur(16px)",
            WebkitBackdropFilter: "blur(16px)",
            boxShadow: "0 0 80px rgba(244,200,115,0.10)",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            gap: 16,
            textAlign: "center",
          }}
        >
          <button
            className="close-btn"
            onClick={() => set({ gift: -1 })}
            aria-label="Đóng"
          >
            <svg
              width="14"
              height="14"
              viewBox="0 0 14 14"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.2"
              strokeLinecap="round"
            >
              <path d="M2 2l10 10M12 2L2 12" />
            </svg>
          </button>
          <span
            style={{
              fontSize: 11,
              fontWeight: 400,
              letterSpacing: "0.34em",
              textTransform: "uppercase",
              color: "#E3C27E",
            }}
          >
            {WISHES[gi][0]}
          </span>
          <p
            style={{
              margin: 0,
              fontFamily: "'Cormorant Garamond',serif",
              fontStyle: "italic",
              fontWeight: 400,
              fontSize: "clamp(22px,2.6vw,28px)",
              lineHeight: 1.35,
              color: "#F6EBD3",
              textWrap: "pretty",
            }}
          >
            {WISHES[gi][1]}
          </p>
          <span
            style={{
              display: "flex",
              alignItems: "center",
              gap: 10,
              fontSize: 11,
              fontWeight: 300,
              letterSpacing: "0.24em",
              color: "#A89874",
            }}
          >
            <span style={{ width: 20, height: 1, background: "#6E6450" }} />
            Món quà {gi + 1} / 5
            <span style={{ width: 20, height: 1, background: "#6E6450" }} />
          </span>
        </div>
      </div>

      <div
        style={{
          position: "absolute",
          right: "clamp(16px,3vw,32px)",
          bottom: "clamp(16px,3.5vh,32px)",
          display: "flex",
          gap: 10,
          opacity: ui.ready ? 1 : 0,
          transition: "opacity 2.4s ease",
        }}
      >
        <button
          className="icon-btn"
          onClick={toggleSound}
          aria-label="Toggle sound"
          title="Sound"
        >
          {ui.soundOn ? (
            <svg
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.3"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" />
              <path d="M15.5 9a4 4 0 0 1 0 6" />
              <path d="M18 6.5a7.5 7.5 0 0 1 0 11" />
            </svg>
          ) : (
            <svg
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.3"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" />
              <path d="M16 10l4 4M20 10l-4 4" />
            </svg>
          )}
        </button>
        <button
          className="icon-btn"
          onClick={() => sceneRef.current?.reset()}
          aria-label="Reset rotation"
          title="Reset view"
        >
          <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.3"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M4.5 12a7.5 7.5 0 1 0 2.2-5.3" />
            <path d="M4.5 4.5v3.2h3.2" />
          </svg>
        </button>
      </div>
    </div>
  );
}
