-- Migration 0022 — editable display icons for mineral type master data.
-- Keeps the existing mineral_types API backward-compatible by adding optional
-- metadata fields used only by UI surfaces that render mineral icons.

ALTER TABLE mineral_types
  ADD COLUMN IF NOT EXISTS icon_key TEXT,
  ADD COLUMN IF NOT EXISTS icon_color TEXT,
  ADD COLUMN IF NOT EXISTS icon_bg_color TEXT;

UPDATE mineral_types AS mt
SET
  icon_key = COALESCE(NULLIF(btrim(mt.icon_key), ''), seed.icon_key),
  icon_color = COALESCE(NULLIF(btrim(mt.icon_color), ''), seed.icon_color),
  icon_bg_color = COALESCE(NULLIF(btrim(mt.icon_bg_color), ''), seed.icon_bg_color),
  updated_at = NOW()
FROM (
  VALUES
    ('29', 'gem', '#d97706', '#fef3c7'),
    ('01', 'coins', '#7c3aed', '#ede9fe'),
    ('02', 'gem', '#d97706', '#fef3c7'),
    ('03', 'coins', '#64748b', '#f1f5f9'),
    ('04', 'circle-dollar-sign', '#b45309', '#ffedd5'),
    ('05', 'hexagon', '#2563eb', '#dbeafe'),
    ('07', 'anvil', '#475569', '#e2e8f0'),
    ('08', 'box', '#64748b', '#f1f5f9'),
    ('09', 'box', '#475569', '#e2e8f0'),
    ('10', 'mountain', '#0891b2', '#cffafe'),
    ('11', 'mountain', '#c2410c', '#ffedd5'),
    ('12', 'brick-wall', '#b91c1c', '#fee2e2'),
    ('13', 'layers', '#7c3aed', '#ede9fe'),
    ('14', 'atom', '#4f46e5', '#e0e7ff'),
    ('15', 'mountain', '#059669', '#d1fae5'),
    ('16', 'flame', '#1f2937', '#e5e7eb'),
    ('17', 'mountain', '#6b7280', '#f3f4f6'),
    ('18', 'gem', '#db2777', '#fce7f3'),
    ('19', 'brick-wall', '#92400e', '#fef3c7'),
    ('20', 'sparkles', '#9333ea', '#f3e8ff'),
    ('21', 'sparkles', '#0f766e', '#ccfbf1'),
    ('22', 'droplets', '#0284c7', '#e0f2fe'),
    ('23', 'mountain', '#64748b', '#f1f5f9'),
    ('25', 'flame', '#111827', '#e5e7eb'),
    ('26', 'brick-wall', '#ca8a04', '#fef9c3'),
    ('27', 'brick-wall', '#dc2626', '#fee2e2'),
    ('28', 'atom', '#4338ca', '#e0e7ff'),
    ('30', 'sparkles', '#7c3aed', '#ede9fe'),
    ('31', 'beaker', '#0891b2', '#cffafe'),
    ('32', 'mountain', '#78716c', '#f5f5f4'),
    ('33', 'beaker', '#16a34a', '#dcfce7'),
    ('34', 'gem', '#0f766e', '#ccfbf1'),
    ('35', 'atom', '#7c2d12', '#ffedd5'),
    ('36', 'landmark', '#4f46e5', '#e0e7ff'),
    ('37', 'hotel', '#2563eb', '#dbeafe'),
    ('38', 'beaker', '#0e7490', '#cffafe'),
    ('39', 'beaker', '#0369a1', '#e0f2fe'),
    ('40', 'shopping-cart', '#16a34a', '#dcfce7'),
    ('41', 'tree-pine', '#15803d', '#dcfce7'),
    ('42', 'waves', '#0284c7', '#e0f2fe'),
    ('43', 'sparkles', '#0d9488', '#ccfbf1'),
    ('44', 'gem', '#db2777', '#fce7f3'),
    ('45', 'mountain', '#475569', '#e2e8f0')
) AS seed(code, icon_key, icon_color, icon_bg_color)
WHERE mt.code = seed.code
  AND (
    mt.icon_key IS NULL OR btrim(mt.icon_key) = ''
    OR mt.icon_color IS NULL OR btrim(mt.icon_color) = ''
    OR mt.icon_bg_color IS NULL OR btrim(mt.icon_bg_color) = ''
  );
