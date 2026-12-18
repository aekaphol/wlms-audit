// เชื่อมแอปกับ Firestore ถ้ายังไม่ใส่ config แอปจะเก็บข้อมูลในเครื่องเหมือนเดิม
(() => {
  const cfg = window.FIREBASE_CONFIG;
  if (!cfg) return;
  // บัญชีกลางของร้าน รหัสผ่านใน Firebase คือ "wlms-" ตามด้วยรหัส 4 หลัก (ไม่เก็บรหัสไว้ในไฟล์นี้)
  const EMAIL = "staff@wlms-audit.com";
  const V = "https://www.gstatic.com/firebasejs/10.12.2/firebase-";

  function loginForm(A, auth) {
    const box = document.createElement("div");
    box.style.cssText = "position:fixed;inset:0;z-index:99;overflow:auto;background:var(--bg);display:flex;padding:24px";
    const wrap = document.createElement("div");
    wrap.style.cssText = "margin:auto;width:100%;max-width:300px;text-align:center";
    wrap.innerHTML = '<img src="icon-192.png" alt="" width="96" height="96" style="border-radius:20px"><h2>ใส่รหัสเข้าใช้งาน</h2><div aria-live="polite" style="font-size:32px;letter-spacing:12px;height:48px"></div><div class="mute" role="status" style="min-height:24px"></div><div style="display:grid;grid-template-columns:repeat(3,1fr);gap:12px;margin-top:8px"></div>';
    box.append(wrap);
    const [dots, msg, pad] = [...wrap.children].slice(2);
    let pin = "", busy = false;
    const show = () => dots.textContent = "●".repeat(pin.length) + "○".repeat(4 - pin.length);

    function press(k) {
      if (busy) return;
      if (k === "⌫") pin = pin.slice(0, -1);
      else if (k === "ล้าง") pin = "";
      else if (pin.length < 4) pin += k;
      msg.textContent = "";
      show();
      if (pin.length < 4) return;
      busy = true;
      msg.textContent = "กำลังตรวจรหัส…";
      A.signInWithEmailAndPassword(auth, EMAIL, "wlms-" + pin)
        .catch(err => {
          msg.textContent = err.code === "auth/too-many-requests" ? "ลองผิดหลายครั้ง รอสักครู่แล้วลองใหม่"
            : err.code === "auth/network-request-failed" ? "ไม่มีอินเทอร์เน็ต"
            : ["auth/invalid-credential", "auth/user-not-found", "auth/wrong-password"].includes(err.code) ? "รหัสไม่ตรง หรือยังไม่ได้สร้างบัญชีใน Firebase"
            : err.code === "auth/operation-not-allowed" || err.code === "auth/configuration-not-found" ? "ยังไม่ได้เปิด Email/Password ใน Firebase"
            : "เข้าไม่ได้";
          msg.textContent += " (" + err.code + ")";
          pin = "";
          busy = false;
          show();
        });
    }

    for (const k of ["1", "2", "3", "4", "5", "6", "7", "8", "9", "ล้าง", "0", "⌫"]) {
      const b = document.createElement("button");
      b.type = "button";
      b.textContent = k;
      b.setAttribute("aria-label", k === "⌫" ? "ลบ" : k);
      b.style.cssText = "height:68px;border-radius:16px;touch-action:manipulation;font-size:" + (k === "ล้าง" ? "18px" : "28px");
      b.onclick = () => press(k);
      pad.append(b);
    }
    show();
    document.body.append(box);
    return box;
  }

  async function connect() {
    const [app, A, F] = await Promise.all([import(V + "app.js"), import(V + "auth.js"), import(V + "firestore.js")]);
    const fb = app.initializeApp(cfg), auth = A.getAuth(fb), fs = F.getFirestore(fb);
    await new Promise(done => {
      let form;
      const stop = A.onAuthStateChanged(auth, user => {
        if (user) { form?.remove(); done(); queueMicrotask(() => stop()); }
        else form ||= loginForm(A, auth);
      });
    });
    const docRef = path => {
      const r = F.doc(fs, path);
      return {
        set: d => F.setDoc(r, d),
        get: async () => { const s = await F.getDoc(r); return { exists: s.exists(), data: () => s.data() }; },
        delete: () => F.deleteDoc(r),
        update: d => F.setDoc(r, d, { merge: true }),
        onSnapshot: (next, err) => F.onSnapshot(r, s => next({ exists: s.exists(), data: () => s.data() }), err)
      };
    };
    return {
      doc: docRef,
      collection: name => ({
        doc: id => docRef(name + "/" + id),
        onSnapshot: (next, err) => F.onSnapshot(F.collection(fs, name), next, err)
      })
    };
  }

  window.claude = {
    use: async name => name !== "db" ? null : connect().catch(() => {
      document.getElementById("status").textContent = "ต่อ Firebase ไม่ได้ ตรวจอินเทอร์เน็ตแล้วรีเฟรช";
      return new Promise(() => {});
    })
  };
})();
