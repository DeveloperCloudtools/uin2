// Catálogo das funcionalidades do kiosk. Sem dependências de Node, para poder
// ser usado no BO (cliente) e no servidor (lib/kiosks.mjs).
// isAction: a funcionalidade é uma ação com página própria no UIN Kiosk
// (ex.: /checkin) e pode ter uma imagem de fundo escolhida no BO.
// As que não são ações (key_card) só existem na API, dentro de outros fluxos.
export const KIOSK_FEATURE_CATALOG = [
  { key: "checkin", isAction: true },
  { key: "checkin_without_reservation", isAction: true },
  { key: "checkout", isAction: true },
  { key: "key_card", isAction: false },
];

export const KIOSK_FEATURES = KIOSK_FEATURE_CATALOG.map((feature) => feature.key);

export function isActionFeature(key) {
  return KIOSK_FEATURE_CATALOG.some(
    (feature) => feature.key === key && feature.isAction
  );
}
