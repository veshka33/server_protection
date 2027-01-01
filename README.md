# NetWar.io — EVE-NG Server Defense & Attack Arena

Массовая онлайн браузерная игра в стиле **EVE-NG / Cisco Packet Tracer / GNS3**, готовая к деплою на **Vercel** с реальным мультиплеером через **Supabase Realtime** (без отдельного WebSocket-сервера!).

## Возможности
- **Вход как в .io играх**: только никнейм, выбор цвета VLAN/AS и сервера (`Global-EU`, `Global-US`, `Cyber-Arena-1` или свой код комнаты).
- **Топология EVE-NG / Packet Tracer**:
  - тёмная чертёжная сетка с масштабированием и перетаскиванием;
  - центральное облако `INTERNET BACKBONE • BGP CORE` (`ISP-CORE`, `IXP-EU`, `IXP-US`, `IXP-ASIA`);
  - пунктирные зоны автономных систем (`AS65xxx • 10.X.0.0/24`);
  - кабели разных типов (`ethernet`, `serial`, `fiber` двойной, `tunnel` IPsec, `backbone`) с метками интерфейсов (`s0/0`, `e0/0`, `eth0`, `ge0/1`);
  - анимированные пакеты, которые летят строго по графу подключённых кабелей!
- **Гибридное управление (визуально + CLI-терминал)**:
  - визуальные кнопки, drag & drop узлов, прокладка кабелей, панель инспектора справа;
  - встроенная консоль (`~` / `` ` ``): `help`, `status`, `players`, `whois`, `ls`, `nmap`, `ddos`, `sqli`, `exploit`, `brute`, `hijack`, `buy`, `connect`, `patch`, `scrub`, `repair`, `shutdown`, `iptables drop AS65xxx`, `goto`, `clear`.
- **13 сетевых устройств**: Router, Switch, Firewall, Web Server, Database Server, DNS/NTP Server, DC Rack Server, Load Balancer/WAF, IDS/IPS, Honeypot, VPN/IPsec Gateway, Attack Rig/Bot PC, ISP Cloud.
- **Локальная AI-арена из коробки**: если ключи Supabase ещё не заданы, игра автоматически запускает живую арену с AI-ботами.

## Локальный запуск
```bash
npm install
npm run dev
```

## Деплой на Vercel + Supabase Realtime (массовый онлайн)
1. Создайте бесплатный проект на [Supabase](https://supabase.com/). Таблицы создавать **не нужно** — используется **Supabase Realtime (Broadcast + Presence)**.
2. Скопируйте **Project URL** и **anon public key** из `Project Settings → API`.
3. Запушьте репозиторий на GitHub и импортируйте его в **Vercel** (Framework Preset: `Vite`, Build Command: `npm run build`, Output Directory: `dist`).
4. В настройках проекта Vercel (`Settings → Environment Variables`) добавьте:
   - `VITE_SUPABASE_URL` = ваш Project URL
   - `VITE_SUPABASE_ANON_KEY` = ваш anon public key
5. Сделайте **Redeploy** — теперь все игроки на Vercel автоматически попадают в один живой онлайн-канал!

## Иконки устройств (`public/icons/`)
Уже добавлены и оптимизированы ваши 3 прозрачных PNG:
- `router.png`
- `web-server.png`
- `db-server.png`

Остальные слоты пока используют векторные заглушки в стиле EVE-NG — как только закинете PNG с прозрачным фоном в `public/icons/`, они автоматически заменятся:
- `firewall.png`
- `switch.png`
- `cloud-isp.png`
- `pc-bot.png`
- `ids-ips.png`
- `load-balancer.png`
- `honeypot.png`
- `dns-server.png`
- `rack-server.png`
- `vpn-gateway.png`
