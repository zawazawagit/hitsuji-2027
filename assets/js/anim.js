/* ==========================================================================
   anim.js — トップページの動き
   - 見出しを1文字ずつ（自前で分割して GSAP で動かす）
   - 押すと羊が降ってきて積み重なる（Matter.js の物理演算）
   - スクロールに合わせた動き（GSAP ScrollTrigger）
   OS の「視差効果を減らす」がオンのときは、すべて止めて静かに表示します。
   ========================================================================== */
(() => {
  const hero = document.querySelector('.hero');
  if (!hero || !window.gsap) return;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  const { gsap } = window;
  if (window.ScrollTrigger) gsap.registerPlugin(ScrollTrigger);
  const rand = (a, b) => a + Math.random() * (b - a);

  /* ---- 文字を1文字ずつ span に分ける（<br> と「12」はそのまま） ---- */
  function split(el) {
    if (!el.getAttribute('aria-label')) el.setAttribute('aria-label', el.textContent.trim());
    const chars = [];
    const walk = parent => {
      [...parent.childNodes].forEach(node => {
        if (node.nodeType === 3) {
          const frag = document.createDocumentFragment();
          for (const ch of node.textContent) {
            if (!ch.trim()) { frag.append(ch); continue; }
            const s = document.createElement('span');
            s.className = 'char';
            s.setAttribute('aria-hidden', 'true');
            s.textContent = ch;
            frag.append(s);
            chars.push(s);
          }
          node.replaceWith(frag);
        } else if (node.nodeType === 1 && node.tagName !== 'BR') {
          if (node.classList.contains('tcy')) {
            node.classList.add('char');
            node.setAttribute('aria-hidden', 'true');
            chars.push(node);
          } else walk(node);
        }
      });
    };
    walk(el);
    return chars;
  }
  const charStyle = '.char{display:inline-block}';
  document.head.insertAdjacentHTML('beforeend', '<style>' + charStyle + '</style>');

  /* ==========================================================================
     1) 最初の登場
     ========================================================================== */
  const heroChars = split(hero.querySelector('h1'));
  const intro = gsap.timeline({ defaults: { ease: 'power3.out' } });
  intro
    .from(heroChars, {
      yPercent: -140,
      opacity: 0,
      rotation: () => rand(-25, 25),
      duration: .7,
      stagger: .06,
      ease: 'back.out(2.2)'
    })
    .from('.hero-copy small', { opacity: 0, duration: .4 }, '-=.4')
    .from('#jump', { scale: .3, opacity: 0, rotation: -12, duration: 1.2, ease: 'elastic.out(1, .5)' }, .25)
    .from('.hero-side > *', { x: 30, opacity: 0, stagger: .1, duration: .5 }, .7)
    .from('.poke', { scale: 0, rotation: -20, duration: .5, ease: 'back.out(3)' }, 1.2);

  /* ==========================================================================
     2) 押すと降ってくる羊（Matter.js）
     ========================================================================== */
  const M = window.Matter;
  const sheepSrc = document.querySelector('#jump img').getAttribute('src');
  const items = [];

  if (M) {
    hero.classList.add('physics');
    const { Engine, Bodies, Composite, Body, Mouse, MouseConstraint } = M;
    const engine = Engine.create();
    engine.gravity.y = 1.1;
    const SHEEP = 0x0002;
    let statics = [];

    // 床・壁・大きな羊（ぶつかる相手）を今の画面サイズで作り直す
    function buildStatic() {
      Composite.remove(engine.world, statics);
      const W = hero.clientWidth, H = hero.clientHeight, t = 400;
      const hr = hero.getBoundingClientRect();
      const r = document.querySelector('#jump img').getBoundingClientRect();
      statics = [
        Bodies.rectangle(W / 2, H + t / 2, W * 3, t, { isStatic: true }),
        Bodies.rectangle(-t / 2, H / 2, t, H * 6, { isStatic: true }),
        Bodies.rectangle(W + t / 2, H / 2, t, H * 6, { isStatic: true }),
        Bodies.circle(r.left - hr.left + r.width / 2, r.top - hr.top + r.height * .46, r.width * .43, { isStatic: true, restitution: .6 })
      ];
      // 見出しの上にも乗れるように
      const h = hero.querySelector('h1').getBoundingClientRect();
      if (h.width) statics.push(Bodies.rectangle(h.left - hr.left + h.width / 2, h.top - hr.top + h.height / 2, h.width, h.height, { isStatic: true, chamfer: { radius: 12 } }));
      Composite.add(engine.world, statics);
    }

    // マウスでつまんで投げられる（タッチ端末ではスクロールを優先して無効）
    if (matchMedia('(pointer: fine)').matches) {
      const mouse = Mouse.create(hero);
      ['wheel', 'mousewheel', 'DOMMouseScroll'].forEach(type => mouse.element.removeEventListener(type, mouse.mousewheel));
      const mc = MouseConstraint.create(engine, { mouse, constraint: { stiffness: .2, render: { visible: false } } });
      mc.collisionFilter.mask = SHEEP;
      Composite.add(engine.world, mc);
    }

    let running = false, visible = true, last = 0;
    function tick(now) {
      const dt = Math.min(32, now - (last || now));
      last = now;
      Engine.update(engine, dt || 16);
      for (const it of items) {
        const { x, y } = it.body.position;
        it.el.style.transform = `translate(${x - it.size / 2}px, ${y - it.size / 2}px) rotate(${it.body.angle}rad)`;
      }
      if (items.length && visible) requestAnimationFrame(tick);
      else { running = false; last = 0; }
    }
    function start() {
      if (!running && items.length && visible) { running = true; requestAnimationFrame(tick); }
    }
    new IntersectionObserver(([e]) => { visible = e.isIntersecting; start(); }).observe(hero);

    let resizeTimer;
    addEventListener('resize', () => { clearTimeout(resizeTimer); resizeTimer = setTimeout(buildStatic, 150); });

    window.HitsujiFX = {
      drop() {
        buildStatic();
        const W = hero.clientWidth;
        const size = Math.max(56, Math.min(110, W * .075));
        const el = document.createElement('img');
        el.src = sheepSrc;
        el.alt = '';
        el.className = 'drop-sheep';
        el.style.setProperty('--s', size + 'px');
        el.draggable = false;
        hero.append(el);
        const body = Bodies.circle(rand(W * .08, W * .92), -size, size * .46, {
          restitution: .5,
          friction: .3,
          density: .002,
          collisionFilter: { category: SHEEP }
        });
        Body.setAngularVelocity(body, rand(-.2, .2));
        Composite.add(engine.world, body);
        items.push({ el, body, size });
        start();
      },
      clear() {
        const old = items.splice(0);
        old.forEach(it => Composite.remove(engine.world, it.body));
        gsap.to(old.map(it => it.el), {
          scale: 0, opacity: 0, duration: .35, stagger: .03,
          onComplete: () => old.forEach(it => it.el.remove())
        });
      },
      celebrate() {
        // みんなでジャンプ！
        items.forEach(it => Body.setVelocity(it.body, { x: rand(-6, 6), y: rand(-22, -14) }));
        start();
        // 紙吹雪
        const box = hero.getBoundingClientRect();
        for (let i = 0; i < 48; i++) {
          const c = document.createElement('i');
          c.className = 'confetti';
          hero.append(c);
          gsap.fromTo(c,
            { x: box.width / 2, y: box.height * .45, rotation: 0, opacity: 1 },
            {
              x: box.width / 2 + rand(-box.width * .5, box.width * .5),
              y: box.height * .45 + rand(-box.height * .45, box.height * .4),
              rotation: rand(-540, 540),
              opacity: 0,
              duration: rand(1.2, 2),
              ease: 'power2.out',
              onComplete: () => c.remove()
            });
        }
      }
    };
  }

  /* ==========================================================================
     3) スクロールに合わせた動き
     ========================================================================== */
  if (!window.ScrollTrigger) return;

  // 各セクションの大見出し：1文字ずつ下から
  document.querySelectorAll('main section:not(.hero) h2, .end h3').forEach(h => {
    const chars = split(h);
    gsap.from(chars, {
      yPercent: 110,
      opacity: 0,
      rotation: () => rand(-8, 8),
      duration: .6,
      stagger: .035,
      ease: 'back.out(1.8)',
      scrollTrigger: { trigger: h, start: 'top 85%', once: true }
    });
  });

  // 福・羊・心：はんこを押すように回って出る
  gsap.from('.stories b', {
    scale: 0,
    rotation: -200,
    duration: .8,
    stagger: .15,
    ease: 'back.out(2)',
    scrollTrigger: { trigger: '.stories', start: 'top 80%', once: true }
  });

  // 早見表：紙が差し込まれるように
  gsap.from('.paper', {
    y: 80,
    rotation: 4,
    opacity: 0,
    duration: .9,
    ease: 'power3.out',
    scrollTrigger: { trigger: '.paper', start: 'top 85%', once: true }
  });

  // みくじの黒い羊：スクロールで転がってくる
  gsap.fromTo('#draw', { xPercent: -140, rotation: -300 }, {
    xPercent: 0,
    rotation: 0,
    ease: 'none',
    scrollTrigger: { trigger: '.lot', start: 'top bottom', end: 'center 60%', scrub: .8 }
  });


  /* ---- トップ：スクロールすると、大きな羊が縮んでロゴに帰っていく ---- */
  const mm = gsap.matchMedia();
  // 登場アニメーションが終わってから作る（同じ文字を動かすため）
  intro.eventCallback('onComplete', () => { mm.add('(min-width: 901px)', heroScroll); ScrollTrigger.refresh(); });
  function heroScroll() {
    const scene = document.querySelector('.scene');
    const big = document.querySelector('#jump img');
    const logo = document.querySelector('.site-head .brand img');
    const headH = document.querySelector('.site-head').offsetHeight;
    // 羊の中心からロゴの中心までの距離と、縮める割合（ページは上に流れていくので、その分を足す）
    let g;
    const geo = () => {
      gsap.set(scene, { clearProps: 'transform' });
      const s = scene.getBoundingClientRect(), b = big.getBoundingClientRect(), l = logo.getBoundingClientRect();
      const travel = hero.offsetHeight;
      g = {
        ox: b.left - s.left + b.width / 2,
        oy: b.top - s.top + b.height / 2,
        dx: (l.left + l.width / 2) - (b.left + b.width / 2),
        dy: (l.top + l.height / 2) - (b.top + b.height / 2 + window.scrollY) + travel,
        k: l.width / b.width
      };
    };
    geo();
    const tl = gsap.timeline({
      scrollTrigger: {
        trigger: hero,
        start: 'top ' + headH,
        end: 'bottom ' + headH,
        scrub: .6,
        invalidateOnRefresh: true,
        onRefreshInit: geo
      }
    });
    tl.to(heroChars, {
        yPercent: () => rand(-220, -100),
        xPercent: () => rand(-60, 60),
        rotation: () => rand(-90, 90),
        opacity: 0,
        stagger: { each: .015, from: 'random' },
        duration: .5,
        ease: 'power2.in'
      }, 0)
      .to('.hero-copy small, .hero-side, .poke', { opacity: 0, y: -40, ease: 'power1.in', duration: .3 }, 0)
      .to(scene, {
        x: () => g.dx,
        y: () => g.dy,
        scale: () => g.k,
        rotation: 360,
        transformOrigin: () => g.ox + 'px ' + g.oy + 'px',
        ease: 'power1.inOut',
        duration: 1
      }, 0)
      .to(scene, { opacity: 0, duration: .05 }, .97)
      .fromTo(logo, { scale: 1 }, { scale: 1.4, yoyo: true, repeat: 1, duration: .04, ease: 'power1.out' }, .97);
    return () => gsap.set([scene, logo], { clearProps: 'all' });
  }
  // スマホ：固定せず、羊が少し回りながら小さくなるだけ
  mm.add('(max-width: 900px)', () => {
    gsap.to('.scene', {
      scale: .7, rotation: 20, opacity: .4, ease: 'none',
      scrollTrigger: { trigger: hero, start: 'top top', end: 'bottom top', scrub: .5 }
    });
  });

  /* ---- 黒とピンクの面：角丸のカードから画面いっぱいに広がる ---- */
  document.querySelectorAll('.year, .lot').forEach(sec => {
    gsap.fromTo(sec,
      { clipPath: 'inset(6% 7% 6% 7% round 48px)' },
      {
        clipPath: 'inset(0% 0% 0% 0% round 0px)',
        ease: 'none',
        scrollTrigger: { trigger: sec, start: 'top 95%', end: 'top 25%', scrub: .5 }
      });
  });

  /* ---- 合言葉：「はみ出」の3文字だけが、列から少しはみ出す（ほかの文字は動かさない） ---- */
  const motto = document.querySelector('.end h3');
  if (motto) {
    const chars = [...motto.querySelectorAll('.char')];
    const text = chars.map(c => c.textContent).join('');
    const at = text.indexOf('はみ出');
    if (at >= 0) {
      const out = chars.slice(at, at + 3);
      out.forEach(c => c.classList.add('hami'));
      gsap.to(out, {
        yPercent: i => [-38, -52, -30][i],
        rotation: i => [-6, 4, 8][i],
        ease: 'none',
        scrollTrigger: {
          trigger: motto,
          start: 'top 80%',
          end: 'center 40%',
          scrub: .6,
          toggleClass: { targets: motto, className: 'is-out' }
        }
      });
    }
  }

  /* ---- 押したあとの反応（結果やカードが出たとき） ---- */
  const pop = (target, vars) => gsap.from(target, Object.assign({ duration: .6, ease: 'back.out(2)' }, vars));

  new MutationObserver(() => {
    const b = document.querySelector('#luck b');
    if (b) pop(b, { scale: 0, rotation: -25, duration: .9, ease: 'elastic.out(1, .4)' });
  }).observe(document.querySelector('#luck'), { childList: true });

  const watchCards = box => new MutationObserver(list => {
    list.forEach(m => m.addedNodes.forEach(n => {
      if (n.nodeType !== 1) return;
      const canvas = n.matches?.('.card-box') ? n.querySelector('canvas') : null;
      if (canvas) pop(canvas, { rotationY: 90, transformPerspective: 900, opacity: 0, duration: .7 });
      if (n.classList?.contains('choice')) pop(n, { x: 40, opacity: 0, delay: [...box.querySelectorAll('.choice')].indexOf(n) * .07, ease: 'power3.out' });
      if (n.matches?.('#answer > h3, #questions > h3')) pop(n, { y: 20, opacity: 0 });
    }));
  });
  ['#answer', '#questions'].forEach(sel => {
    const box = document.querySelector(sel);
    watchCards(box).observe(box, { childList: true, subtree: true });
  });
})();
