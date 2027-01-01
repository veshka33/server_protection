import crypto from "node:crypto";

const REDIS_URL = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const REDIS_TOKEN = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
const KEY = "netwar:world";
const LOCK = "netwar:lock";

const PRICES = {
  server: 150,
  switch: 40,
  firewall: 120,
  ids: 140
};
const ATTACKS = {
  flood: {
    cost: 40,
    damage: 25,
    firewall: 0.25,
    ids: 1
  },
  exploit: {
    cost: 90,
    damage: 55,
    firewall: 0.8,
    ids: 0.3
  },
  virus: {
    cost: 120,
    damage: 35,
    firewall: 1,
    ids: 0.3
  }
};
const COLORS = ["#3fa9f5", "#2ecc71", "#f39c12", "#e056fd", "#ff6b6b", "#1abc9c", "#f1c40f", "#a29bfe"];

async function redis(...command) {
  const response = await fetch(REDIS_URL, {
    method: "POST",
    headers: {
      Authorization: "Bearer " + REDIS_TOKEN
    },
    body: JSON.stringify(command)
  });
  const data = await response.json();
  if (data.error) {
    throw new Error(data.error);
  }
  return data.result;
}

async function loadWorld() {
  const raw = await redis("GET", KEY);
  return raw ? JSON.parse(raw) : { players: {}, attacks: [], log: [] };
}

// Все изменения мира идут под замком, чтобы игроки не затирали друг друга
async function withLock(work) {
  const owner = crypto.randomUUID();
  for (let attempt = 0; attempt < 30; attempt++) {
    if (await redis("SET", LOCK, owner, "NX", "PX", 5000)) {
      try {
        const world = await loadWorld();
        const result = work(world);
        await redis("SET", KEY, JSON.stringify(world));
        return { world, result };
      } finally {
        await redis("DEL", LOCK);
      }
    }
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  throw new Error("Сервер занят, повторите");
}

function addLog(world, text) {
  world.log.push(text);
  world.log = world.log.slice(-25);
}

// Путь от интернета (через роутер игрока) до устройства, минуя тип skip
function hasPath(player, targetId, skip) {
  const queue = ["r"];
  const seen = new Set(queue);
  while (queue.length) {
    const current = queue.shift();
    if (current === targetId) {
      return true;
    }
    for (const link of player.links) {
      if (!link.includes(current)) {
        continue;
      }
      const next = link[0] === current ? link[1] : link[0];
      const device = player.devices.find((item) => item.id === next);
      if (device && device.type !== skip && !seen.has(next)) {
        seen.add(next);
        queue.push(next);
      }
    }
  }
  return false;
}

function settle(player, now) {
  const end = Math.min(now, player.seen + 60000);
  const working = player.devices.filter(
    (device) => device.type === "server" && device.infected < now && hasPath(player, device.id)
  );
  const seconds = Math.max(0, end - player.paid) / 1000;
  player.money = Math.min(5000, player.money + working.length * 3 * seconds);
  player.paid = Math.max(player.paid, end);
}

function resolveAttacks(world, now) {
  const due = world.attacks.filter((attack) => attack.at <= now);
  world.attacks = world.attacks.filter((attack) => attack.at > now);
  for (const attack of due) {
    const from = world.players[attack.from];
    const to = world.players[attack.to];
    const target = to && to.devices.find((device) => device.id === attack.target);
    if (!from || !target || !hasPath(to, target.id)) {
      continue;
    }
    const data = ATTACKS[attack.kind];
    let power = 1;
    for (const defense of ["firewall", "ids"]) {
      // Защиту, которую можно обойти по другому кабелю, не считаем
      if (!hasPath(to, target.id, defense)) {
        power *= data[defense];
      }
    }
    settle(to, now);
    const damage = Math.round(data.damage * power);
    target.hp -= damage;
    if (attack.kind === "virus" && Math.random() < power) {
      target.infected = now + 20000;
    }
    addLog(world, `${from.name} → ${to.name}: ${attack.kind}, урон ${damage}`);
    if (target.hp <= 0) {
      to.devices = to.devices.filter((device) => device !== target);
      to.links = to.links.filter((link) => !link.includes(target.id));
      from.kills += 1;
      from.money += 100;
      addLog(world, `${from.name} уничтожил сервер игрока ${to.name} (+$100)`);
    }
  }
}

function newBase(player) {
  player.devices = [
    { id: "r", type: "router", x: 210, y: 60, hp: 100, infected: 0 },
    { id: "d1", type: "switch", x: 210, y: 220, hp: 100, infected: 0 },
    { id: "d2", type: "server", x: 100, y: 340, hp: 100, infected: 0 },
    { id: "d3", type: "server", x: 320, y: 340, hp: 100, infected: 0 }
  ];
  player.links = [["r", "d1"], ["d1", "d2"], ["d1", "d3"]];
  player.seq = 4;
  player.money = 300;
  player.shield = Date.now() + 60000;
}

function join(world, body, now) {
  const name = String(body.name || "").trim();
  if (!/^[\p{L}\p{N}_-]{2,14}$/u.test(name)) {
    throw new Error("Имя: 2–14 букв, цифр, _ или -");
  }
  for (const player of Object.values(world.players)) {
    if (now - player.seen > 3600000) {
      delete world.players[player.id];
    }
  }
  const players = Object.values(world.players);
  if (players.some((player) => player.name.toLowerCase() === name.toLowerCase())) {
    throw new Error("Это имя занято");
  }
  if (players.length >= 40) {
    throw new Error("Сервер заполнен (40 игроков)");
  }
  let slot = 0;
  while (players.some((player) => player.slot === slot)) {
    slot++;
  }
  const player = {
    id: crypto.randomUUID().slice(0, 8),
    token: crypto.randomUUID(),
    name: name,
    slot: slot,
    color: COLORS[slot % COLORS.length],
    seen: now,
    paid: now,
    kills: 0,
    cooldown: 0
  };
  newBase(player);
  world.players[player.id] = player;
  addLog(world, name + " подключился к сети");
  return { id: player.id, token: player.token };
}

function act(world, player, body, now) {
  const device = player.devices.find((item) => item.id === body.device);
  const clamp = (value) => Math.max(30, Math.min(390, Number(value) || 30));
  const spend = (price) => {
    if (player.money < price) {
      throw new Error("Не хватает денег: нужно $" + price);
    }
    player.money -= price;
  };
  if (body.action === "buy" && Object.hasOwn(PRICES, body.type)) {
    if (player.devices.length >= 16) {
      throw new Error("Максимум 16 устройств");
    }
    spend(PRICES[body.type]);
    player.devices.push({
      id: "d" + player.seq++,
      type: body.type,
      x: clamp(body.x),
      y: clamp(body.y),
      hp: 100,
      infected: 0
    });
  } else if (body.action === "move" && device) {
    device.x = clamp(body.x);
    device.y = clamp(body.y);
  } else if (body.action === "link" && body.a !== body.b) {
    const own = (id) => player.devices.some((item) => item.id === id);
    if (!own(body.a) || !own(body.b)) {
      throw new Error("Кабель только между своими устройствами");
    }
    const index = player.links.findIndex((link) => link.includes(body.a) && link.includes(body.b));
    if (index >= 0) {
      player.links.splice(index, 1);
    } else {
      player.links.push([body.a, body.b]);
    }
  } else if (body.action === "remove" && device && device.type !== "router") {
    player.devices = player.devices.filter((item) => item !== device);
    player.links = player.links.filter((link) => !link.includes(device.id));
    player.money += PRICES[device.type] / 2;
  } else if (body.action === "repair" && device && device.type === "server") {
    spend(40);
    device.hp = Math.min(100, device.hp + 50);
    device.infected = 0;
  } else if (body.action === "respawn") {
    if (player.devices.some((item) => item.type === "server")) {
      throw new Error("У вас ещё есть серверы");
    }
    newBase(player);
  } else if (body.action === "attack" && Object.hasOwn(ATTACKS, body.kind)) {
    const enemy = world.players[body.owner];
    const target = enemy && enemy.devices.find((item) => item.id === body.device);
    const online = player.devices.some((item) => item.type === "server" && hasPath(player, item.id));
    if (!enemy || enemy === player || !target || target.type !== "server") {
      throw new Error("Выберите чужой сервер");
    }
    if (now - enemy.seen > 60000) {
      throw new Error("Игрок не в сети");
    }
    if (enemy.shield > now) {
      throw new Error("Новичок под защитой (60 с)");
    }
    if (!online) {
      throw new Error("Нужен ваш сервер, подключённый к роутеру");
    }
    if (!hasPath(enemy, target.id)) {
      throw new Error("Destination host unreachable");
    }
    if (player.cooldown > now) {
      throw new Error("Канал занят, подождите");
    }
    spend(ATTACKS[body.kind].cost);
    player.cooldown = now + 3000;
    player.shield = 0;
    world.attacks.push({
      from: player.id,
      to: enemy.id,
      target: target.id,
      kind: body.kind,
      start: now,
      at: now + 5000
    });
  } else {
    throw new Error("Действие недоступно");
  }
}

function authorize(world, body) {
  const player = world.players[body.id];
  if (!player || player.token !== body.token) {
    throw new Error("LOGIN");
  }
  return player;
}

function view(world, id, now) {
  const players = Object.values(world.players).map(({ token, ...player }) => ({
    ...player,
    online: now - player.seen < 60000
  }));
  return { now, you: id, players, attacks: world.attacks, log: world.log };
}

export default async function handler(request, response) {
  response.setHeader("Cache-Control", "no-store");
  if (request.method !== "POST") {
    return response.status(405).json({ error: "POST only" });
  }
  if (!REDIS_URL || !REDIS_TOKEN) {
    return response.status(500).json({ error: "Не подключена база Redis (см. README)" });
  }
  try {
    const body = request.body || {};
    const now = Date.now();
    let id = body.id;
    let world;
    if (body.action === "join") {
      const joined = await withLock((draft) => join(draft, body, now));
      world = joined.world;
      id = joined.result.id;
      return response.status(200).json({ ...view(world, id, now), auth: joined.result });
    }
    world = await loadWorld();
    let player = authorize(world, body);
    const needsWrite =
      body.action !== "state" ||
      now - player.seen > 20000 ||
      world.attacks.some((attack) => attack.at <= now);
    let problem = "";
    if (needsWrite) {
      const updated = await withLock((draft) => {
        const current = authorize(draft, body);
        resolveAttacks(draft, now);
        settle(current, now);
        current.seen = now;
        current.paid = now;
        if (body.action !== "state") {
          try {
            act(draft, current, body, now);
          } catch (error) {
            problem = error.message;
          }
        }
      });
      world = updated.world;
      player = world.players[id];
    }
    // Деньги между записями досчитываются только для показа
    settle(player, now);
    return response.status(200).json({ ...view(world, id, now), problem });
  } catch (error) {
    const status = error.message === "LOGIN" ? 401 : 400;
    return response.status(status).json({ error: error.message });
  }
}
