/* Short exhibition battle. Price and counters match the mobile game. The
   encounter, enemy strength, walking pace and supply rate are trial-specific. */
const Hulao = (() => {
  const units = {
    shu_spear:  {hp:420,  dmg:34,  speed:79,  reach:84,  period:1.06, hit:.45, cost:40,  cd:2, limit:6, height:113},
    shu_archer: {hp:300,  dmg:62,  speed:64,  reach:322, period:1.63, hit:.45, cost:80,  cd:4, limit:4, height:113},
    guanyu:     {hp:1700, dmg:145, speed:90,  reach:163, period:1.32, hit:.39, cost:320, cd:9, limit:1, height:161},
    cavalry:    {hp:495,  dmg:85,  speed:141, reach:84,  period:1.16, hit:.45, height:137},
    lvbu:       {hp:1650, dmg:176, speed:79,  reach:151, period:1.24, hit:.39, height:177},
  };
  const cards = ['shu_spear','shu_archer','guanyu'];
  const waves = [[2.7,'cavalry'],[6.9,'cavalry'],[11,'lvbu'],[13,'cavalry'],[16,'cavalry'],
                 [21,'cavalry'],[26,'cavalry'],[29,'cavalry'],[34,'cavalry'],[39,'cavalry']];
  const CAP = 500, STEP = 1/60, LAST = 60;
  const clamp = (a,b,c) => Math.min(c,Math.max(a,b));
  const gate = (team,x,hp) => ({id:-team,team,x,hp,max:hp,kind:'gate',lane:0,flash:0});
  class Match {
    constructor() {
      this.elapsed = 0;
      this.state = 'ready';
      this.food = 190;
      this.count = 0;
      this.wave = 0;
      this.army = [];
      this.gates = [gate(1,88,1500),gate(-1,872,1600)];
      this.next = {shu_spear:0,shu_archer:0,guanyu:0};
      this.kills = 0;
      this.casts = 0;
      this.counterHits = 0;
      this.events = [];
      this.shots = [];
      this.hitStop = 0;
      this.spawn('cavalry',-1,669);
      this.events.length = 0;
    }
    emit(type,props={}) { this.events.push({type,...props}); }
    living(kind) { return this.army.filter(u=>u.kind===kind && u.hp>0); }
    spawn(kind,team,x) {
      const stats=units[kind],id=++this.count;
      const lane=kind==='guanyu'||kind==='lvbu' ? 1.25 : [-1,.6,-.25,1,-.7,.18][(id+1)%6];
      const u={id,kind,team,x,lane,hp:stats.hp,max:stats.hp,flash:0,anim:'idle',clock:0,lock:0,
        attacking:false,hit:false,push:0,skill:kind==='guanyu'?.32:kind==='lvbu'?2.3:0};
      this.army.push(u);
      this.emit('spawn',{u});
      return u;
    }
    choice(kind) {
      if (!cards.includes(kind)) return {why:'unknown'};
      if (this.state!=='ready'&&this.state!=='fight') return {why:'ended'};
      const def=units[kind],alive=this.living(kind);
      if(kind==='guanyu'&&alive.length) {
        const hero=alive[0],cd=Math.max(0,hero.skill);
        return {hero,cd,why:cd>0?'charge':'',cost:0};
      }
      const cd=Math.max(0,this.next[kind]-this.elapsed),cost=def.cost;
      let why = alive.length>=def.limit?'limit':cd>0?'cool':this.food+1e-6<cost?'need':'';
      return {cost,cd,why};
    }
    play(kind) {
      const action=this.choice(kind);
      if(action.why) return false;
      this.state='fight';
      if(action.hero) {
        this.strike(action.hero,true);
        action.hero.skill=10;
        this.casts++;
      } else {
        this.food=Math.max(0,this.food-action.cost);
        this.next[kind]=this.elapsed+units[kind].cd;
        this.spawn(kind,1,118);
      }
      return true;
    }
    strike(u,special=false) {
      u.anim=special?'ult':'attack';
      u.clock=0;
      u.hit=false;
      u.attacking=true;
      u.lock=special?(u.team===1?1.75:2.3):units[u.kind].period;
      if(special) this.emit('windup',{u});
    }
    damage(t,n,push=0,heavy=false) {
      if(t.hp<=0) return;
      t.hp=Math.max(0,t.hp-n);
      t.flash=.115;
      this.emit('hit',{u:t,n,heavy});
      if(t.kind==='gate') {
        if(!t.hp) this.state=t.team===1?'loss':'win';
        return;
      }
      if(!t.hp) {
        t.anim='death';t.clock=0;t.attacking=false;t.push=-t.team*70;
        if(t.team===-1) {
          this.food=Math.min(CAP,this.food+40);
          this.kills++;
        }
        if(t.kind==='guanyu')this.next.guanyu=this.elapsed+9;
        this.emit('down',{u:t});
      } else if(push && t.kind!=='lvbu') {
        t.push=-t.team*push;
        t.anim='hurt';t.attacking=false;t.clock=0;t.lock=.34;
      }
    }
    foes(u) {
      return this.army.filter(f=>f.team!==u.team && f.hp>0)
        .sort((a,b)=>(a.x-b.x)*u.team);
    }
    resolve(u) {
      const s=units[u.kind],gate=this.gates[u.team===1?1:0];
      const foes=this.foes(u);
      if(u.anim==='ult') {
        if(u.kind==='guanyu') {
          this.shots.push({type:'wave',x:u.x-35,from:u.x,to:gate.x,t:0,span:.5,seen:new Set()});
          this.emit('blast',{u});
        } else {
          const near=foes.filter(f=>f.x>=u.x-250);
          for(const f of near) this.damage(f,285,520,true);
          if(u.x-gate.x<=250)this.damage(gate,220,0,true);
          this.emit('blast',{u});
        }
        this.hitStop=.075;
        return;
      }
      const close=foes.filter(f=>(f.x-u.x)*u.team<=s.reach+24);
      if((gate.x-u.x)*u.team<=s.reach+15)close.push(gate);
      if(u.kind==='shu_archer') {
        const tar=close.find(f=>f.id===u.target)||close[0];
        if(!tar)return;
        this.shots.push({type:'arrow',x:u.x,from:u.x,to:tar.x,lane:u.lane,target:tar,t:0,
          span:Math.max(.12,Math.abs(tar.x-u.x)/810),dmg:s.dmg});
      } else {
        for(const f of (u.kind==='guanyu'||u.kind==='lvbu'?close:close.slice(0,1))) {
          const bonus=u.kind==='shu_spear'&&f.kind==='cavalry';
          if(bonus)this.counterHits++;
          this.damage(f,Math.round(s.dmg*(bonus?1.6:1)));
        }
      }
    }
    move(u,dt) {
      u.clock+=dt;
      u.flash=Math.max(0,u.flash-dt);
      if(u.push) {
        u.x=clamp(u.x+dt*u.push,106,854);
        u.push*=Math.exp(-6.6*dt);
        if(Math.abs(u.push)<2)u.push=0;
      }
      if(u.hp<=0)return;
      u.skill=Math.max(0,u.skill-dt);
      const def=units[u.kind];
      u.lock=Math.max(0,u.lock-dt);
      if(u.attacking&&!u.hit&&u.clock>=(u.anim==='ult'?(u.team===1?.84:1.75):def.hit)) {
        u.hit=true;this.resolve(u);
      }
      if(u.lock>0)return;
      u.attacking=false;
      const target=this.foes(u)[0]||this.gates[u.team===1?1:0];
      const distance=(target.x-u.x)*u.team;
      // Stagger the line a little so the first row does not obscure the others.
      const spacing = u.kind==='guanyu'||u.kind==='lvbu' ? 0 : Math.round((u.lane+1)*10);
      if(u.kind==='lvbu'&&u.skill<=0&&distance<=189) {
        this.strike(u,true);u.skill=8.2;
      } else if(distance<=def.reach-spacing+.01) {
        u.target=target.id;this.strike(u);
      } else {
        if(u.anim!=='walk'){u.anim='walk';u.clock=0;}
        const dx=Math.min(def.speed*dt,Math.max(0,distance-def.reach+spacing));
        u.x+=dx*u.team;
      }
    }
    advanceShot(p,dt) {
      p.t+=dt;
      const f=Math.min(1,p.t/p.span);
      if(p.type==='arrow') {
        p.to=p.target.x;
        if(f>=1)this.damage(p.target,p.dmg);
      }
      p.x=p.from+f*(p.to-p.from);
      if(p.type==='wave') {
        for(const t of this.army) {
          if(t.team===-1&&t.hp>0&&t.x<=p.x+4&&!p.seen.has(t.id)){
            this.damage(t,740,815,true);p.seen.add(t.id);
          }
        }
        if(f>=1)this.damage(this.gates[1],520,0,true);
      }
    }
    step() {
      if(this.state!=='fight')return;
      if(this.hitStop>0){this.hitStop-=STEP;return;}
      this.elapsed+=STEP;
      this.food=Math.min(CAP,this.food+STEP*34);
      for(const base of this.gates)base.flash=Math.max(0,base.flash-STEP);
      if(this.wave<waves.length && this.elapsed>=waves[this.wave][0]){
        this.spawn(waves[this.wave++][1],-1,836);
      }
      for(const u of this.army) {
        this.move(u,STEP);
        if(this.state!=='fight')break;
      }
      if(this.state==='fight')for(const p of this.shots) {
        this.advanceShot(p,STEP);
        if(this.state!=='fight')break;
      }
      this.army=this.army.filter(t=>t.hp>0||t.clock<1.05);
      this.shots=this.shots.filter(p=>p.t<p.span);
      if(this.state==='fight'&&this.elapsed>=LAST)this.state='timeout';
    }
  }
  return {Match,cards,units,STEP,LAST,CAP,clamp};
})();
if (typeof module!=='undefined' && module.exports) module.exports=Hulao;
