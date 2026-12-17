// เชื่อมแอปกับ Firestore ถ้ายังไม่ใส่ config แอปจะเก็บข้อมูลในเครื่องเหมือนเดิม
(() => {
  const cfg = window.FIREBASE_CONFIG;
  if (!cfg) return;
  // บัญชีกลางของร้าน รหัสผ่านใน Firebase คือ "wlms-" ตามด้วยรหัส 4 หลัก (ไม่เก็บรหัสไว้ในไฟล์นี้)
  const EMAIL = "staff@wlms-audit.com";
  const V = "https://www.gstatic.com/firebasejs/10.12.2/firebase-";

  function loginForm(A, auth) {
    const box = document.createElement("form");
    box.style.cssText = "position:fixed;inset:0;z-index:99;background:var(--bg);display:flex;flex-direction:column;justify-content:center;gap:10px;padding:24px";
    box.innerHTML = '<h2>ใส่รหัสเข้าใช้งาน</h2><input name="pin" type="password" inputmode="numeric" pattern="[0-9]{4}" maxlength="4" placeholder="รหัส 4 หลัก" required autocomplete="off" style="text-align:center;font-size:24px;letter-spacing:8px"><button class="primary">เข้าใช้งาน</button><div class="mute"></div>';
    box.onsubmit = e => {
      e.preventDefault();
      const msg = box.lastChild;
      msg.textContent = "กำลังตรวจรหัส…";
      A.signInWithEmailAndPassword(auth, EMAIL, "wlms-" + box.elements.pin.value)
        .catch(err => {
          msg.textContent = err.code === "auth/too-many-requests" ? "ลองผิดหลายครั้ง รอสักครู่แล้วลองใหม่"
            : err.code === "auth/network-request-failed" ? "ไม่มีอินเทอร์เน็ต"
            : "เข้าไม่ได้ ตรวจรหัสอีกครั้ง";
          box.elements.pin.value = "";
        });
    };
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
