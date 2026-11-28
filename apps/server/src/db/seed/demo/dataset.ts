/** Fictional allowlist only — never copy names from docs/design/references/. */

export const DEMO_TELEGRAM_ID_START = 9000000001;
export const DEMO_TELEGRAM_ID_END = 9000000012;

export type DemoPerson = {
  telegramId: number;
  username: string;
  displayName: string;
  role: "superadmin" | "admin" | "member" | "applicant";
  membership?: "active" | "suspended" | "terminated";
};

export const DEMO_PEOPLE: DemoPerson[] = [
  {
    telegramId: 9000000001,
    username: "demo_super",
    displayName: "Игорь Северный",
    role: "superadmin",
    membership: "active",
  },
  {
    telegramId: 9000000002,
    username: "demo_admin",
    displayName: "Марина Дубовая",
    role: "admin",
    membership: "active",
  },
  {
    telegramId: 9000000003,
    username: "demo_organizer",
    displayName: "Павел Речной",
    role: "member",
    membership: "active",
  },
  {
    telegramId: 9000000004,
    username: "demo_member_a",
    displayName: "Анна Кедровая",
    role: "member",
    membership: "active",
  },
  {
    telegramId: 9000000005,
    username: "demo_member_b",
    displayName: "Кирилл Озёрный",
    role: "member",
    membership: "active",
  },
  {
    telegramId: 9000000006,
    username: "demo_member_c",
    displayName: "Ольга Сосновая",
    role: "member",
    membership: "active",
  },
  {
    telegramId: 9000000007,
    username: "demo_member_d",
    displayName: "Денис Полевой",
    role: "member",
    membership: "active",
  },
  {
    telegramId: 9000000008,
    username: "demo_member_e",
    displayName: "Елена Луговская",
    role: "member",
    membership: "active",
  },
  {
    telegramId: 9000000009,
    username: "demo_suspended",
    displayName: "Сергей Снежный",
    role: "member",
    membership: "suspended",
  },
  {
    telegramId: 9000000010,
    username: "demo_terminated",
    displayName: "Наталья Ветровая",
    role: "member",
    membership: "terminated",
  },
  {
    telegramId: 9000000011,
    username: "demo_member_f",
    displayName: "Роман Берёзов",
    role: "member",
    membership: "active",
  },
  {
    telegramId: 9000000012,
    username: "demo_applicant",
    displayName: "Татьяна Ручьёва",
    role: "applicant",
  },
];

export const DEMO_NAME_ALLOWLIST = DEMO_PEOPLE.map((p) => p.displayName);

export const DEMO_VENUES = [
  {
    key: "venue-a",
    name: "Клубный зал на Арбате",
    address: "Москва, ул. Арбат, д. 10 (вымышленный адрес)",
  },
  {
    key: "venue-b",
    name: "Переговорная у Патриарших",
    address: "Москва, Патриаршие пруды, д. 3 (вымышленный адрес)",
  },
  {
    key: "venue-c",
    name: "Библиотека на Полянке",
    address: "Москва, ул. Большая Полянка, д. 7 (вымышленный адрес)",
  },
] as const;
