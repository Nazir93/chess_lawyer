# Что нужно от заказчика для акта (пилот 34)

Короткий список. Staging на `lawyerchess.com` уже работает на вымышленных данных; **акт** без пунктов ниже не подписываем.

## Обязательно

1. **Q33 хвост**
   - контакты клуба (телефон / email / адрес для сайта);
   - ссылка на Telegram-канал (или «канала не будет»);
   - доступы Метрика / Вебмастер / Search Console — или явное «позже, индексацию не включать».
2. **Production**
   - отдельный VPS (или подтверждение, что бой = этот же контур — тогда зафиксировать письменно);
   - S3 / object storage в РФ для файлов и бэкапов (сейчас на staging локальный volume).
3. **BotFather**
   - Domain = `app.lawyerchess.com` подтверждён;
   - Menu Button / webhook смотрят на staging или на будущий бой (явно).

## Желательно до акта (device matrix)

- Android + Telegram Mini App;
- Telegram Desktop Mini App;
- установленный PWA (iOS и/или Android).

Инженер может вести API smoke и чек-листы на демо-данных без этих устройств; для акта нужны живые галочки.

## Уже закрыто с нашей стороны

- Q01 оператор + ФИО;
- staging DNS/Caddy `lawyerchess.com`;
- dry-run AC-1;
- k6 / API smoke (см. `docs/acceptance/`, `docs/ops/`);
- admin desk (фича 73) и reference gaps 74–79 на `main`.
