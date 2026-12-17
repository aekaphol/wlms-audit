// เชื่อมแอปกับ Firestore ถ้ายังไม่ใส่ config แอปจะเก็บข้อมูลในเครื่องเหมือนเดิม
(() => {
  const cfg = window.FIREBASE_CONFIG;
  if (!cfg) return;
  const V = "https://www.gstatic.com/firebasejs/10.12.2/firebase-";

  function loginForm(A, auth) {
    const box = document.createElement("form");
    box.style.cssText = "position:fixed;inset:0;z-index:99;background:var(--bg);display:flex;flex-direction:column;justify-content:center;gap:10px;padding:24px";
    box.innerHTML = '<h2>เข้าสู่ระบบ</h2><input name="email" type="email" placeholder="อีเมล" required autocomplete="username"><input name="pass" type="password" placeholder="รหัสผ่าน" required autocomplete="current-password"><button class="primary">เข้าสู่ระบบ</button><div class="mute"></div>';
    box.onsubmit = e => {
      e.preventDefault();
      A.signInWithEmailAndPassword(auth, box.email.value, box.pass.value)
        .catch(() => box.lastChild.textContent = "เข้าไม่ได้ ตรวจอีเมล รหัสผ่าน และอินเทอร์เน็ต");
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
