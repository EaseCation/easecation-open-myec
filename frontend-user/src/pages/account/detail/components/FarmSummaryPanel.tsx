import React, { useMemo, useRef, useState } from 'react';
import { App, Avatar, Button, Drawer, Grid, Modal, Progress, Table, Tag, Tooltip } from 'antd';
import {
    CloudOutlined,
    DownloadOutlined,
    EyeOutlined,
    LockOutlined,
    ScissorOutlined,
    ShareAltOutlined,
    UserOutlined,
} from '@ant-design/icons';
import { BACKEND_DOMAIN } from '@common/global';
import { useTheme } from '@common/contexts/ThemeContext';
import { CUSTOM_THEME_PALETTES } from '@common/themes/customPalettes';
import type { BindPlayerDetailBasic } from '@ecuc/shared/types/player.types';
import DataCard from './DataCard';
import EmptyDataState from './EmptyDataState';
import { formatNumber } from '../../../../utils/formatNumber';
import { playerRecordLang } from '../../../../utils/playerRecordLang';
import type {
    FarmFacilitySummary,
    FarmInventorySummary,
    FarmSlot,
    FarmSlotTotals,
    FarmSummary,
} from '../../../../types/gameData';
import './FarmSummaryPanel.css';

interface FarmSummaryPanelProps {
    farmData: FarmSummary | null;
    loading?: boolean;
    player?: BindPlayerDetailBasic | null;
}

type FarmTitle = {
    name: string;
    reason: string;
};

type FarmPersona = {
    name: string;
    body: string;
};

type InventoryGroup = {
    key: string;
    title: string;
    items: Array<{
        id: string;
        cropId: string | null;
        name: string;
        count: number;
        kind: 'product' | 'seed' | 'tool';
    }>;
    empty: string;
};

type InventoryCell = InventoryGroup['items'][number] | null;

type FarmFacilityDefinition = {
    id: string;
    itemIds: string[];
    name: string;
    icon: string;
};

type FarmFacilityView = FarmFacilityDefinition & {
    count: number;
    owned: boolean;
    level?: number;
    installed?: boolean;
    iconUrl: string;
};

type FarmCollectionView = FarmProductDefinition & {
    id: string;
    owned: boolean;
    firstObtainedAt: string | null;
    iconUrl: string;
};

type FarmProductDefinition = {
    name: string;
    texture: string;
    aliases?: string[];
};

type CompleteFarmSummary = FarmSummary & {
    player: NonNullable<FarmSummary['player']>;
    inventory: FarmInventorySummary;
    slots: FarmSlot[];
    slotTotals: FarmSlotTotals;
    recentFcSpends: NonNullable<FarmSummary['recentFcSpends']>;
};

const { useBreakpoint } = Grid;

const textureUrl = (path: string) => `${import.meta.env.BASE_URL}ecfarm/${path}`;

const TEXTURED_CROPS = new Set([
    'bamboo_shoot',
    'beetroot',
    'broccoli',
    'cabbage',
    'carrot',
    'cauliflower',
    'coffee',
    'cucumber',
    'eggplant',
    'grapes',
    'kiwis',
    'lettuce',
    'nether_wart',
    'parsnip',
    'peas',
    'pineapple',
    'potato',
    'radish',
    'rhubarb',
    'rutabaga',
    'strawberry',
    'sweet_potato',
    'spinach',
    'tea',
    'tomato',
    'turnip',
    'wheat',
]);

const TEXTURED_BUSHES = new Set([
    'blackberry',
    'blueberry',
    'cranberry',
    'elderberry',
    'raspberry',
]);

const TEXTURED_SUPPORT_ITEMS = new Set([
    'coal',
    'coal_daily',
    'fertilizer',
    'flour',
    'placeable_alchemy',
    'placeable_brewery',
    'placeable_calf',
    'placeable_chick',
    'placeable_grinder',
    'placeable_idle_pool',
    'placeable_master_memorial',
    'placeable_oven',
    'placeable_stirring',
    'placeable_straw_burn_pit',
    'placeable_workbench',
    'reinforced_watering_can',
    'ripen_powder',
    'scarecrow_core_standard',
    'scarecrow_core_t1',
    'scarecrow_core_t2',
    'scarecrow_core_t3',
    'straw',
    'sugar',
    'watering_can',
    'wood',
]);

// The supplied textures use Chinese filenames while the farm API returns English IDs.
// Keep that translation at this boundary so neither leaks into the UI.
const FARM_PRODUCT_DEFINITIONS: Record<string, FarmProductDefinition> = {
    harvest_wreath: {
        name: 'farm.itemNames.harvestWreath',
        texture: 'harvest_wreath.png',
        aliases: ['harvest_garland', 'bumper_crop_wreath', 'bountiful_wreath'],
    },
    potato_chips: { name: 'farm.itemNames.potatoChips', texture: 'potato_chips.png' },
    wheat_beer: {
        name: 'farm.itemNames.wheatBeer',
        texture: 'wheat_beer.png',
        aliases: ['wheat_ale'],
    },
    pastoral_painting: {
        name: 'farm.itemNames.pastoralPainting',
        texture: 'pastoral_painting.png',
        aliases: [
            'rural_painting',
            'farmland_painting',
            'pastoral_oil_painting',
            'landscape_painting',
        ],
    },
    sweet_potato_pie: { name: 'farm.itemNames.sweetPotatoPie', texture: 'sweet_potato_pie.png' },
    carrot_juice: { name: 'farm.itemNames.carrotJuice', texture: 'carrot_juice.png' },
    carrot_cake: { name: 'farm.itemNames.carrotCake', texture: 'carrot_cake.png' },
    strawberry_liqueur: {
        name: 'farm.itemNames.strawberryLiqueur',
        texture: 'strawberry_liqueur.png',
        aliases: ['strawberry_liquor'],
    },
    strawberry_smoothie: {
        name: 'farm.itemNames.strawberrySmoothie',
        texture: 'strawberry_smoothie.png',
    },
    strawberry_pie: { name: 'farm.itemNames.strawberryPie', texture: 'strawberry_pie.png' },
    pineapple_pizza: { name: 'farm.itemNames.pineapplePizza', texture: 'pineapple_pizza.png' },
    pineapple_rum: { name: 'farm.itemNames.pineappleRum', texture: 'pineapple_rum.png' },
    pineapple_juice: { name: 'farm.itemNames.pineappleJuice', texture: 'pineapple_juice.png' },
    blueberry_muffin: { name: 'farm.itemNames.blueberryMuffin', texture: 'blueberry_muffin.png' },
    blueberry_wine: { name: 'farm.itemNames.blueberryWine', texture: 'blueberry_wine.png' },
    cranberry_wine: { name: 'farm.itemNames.cranberryWine', texture: 'cranberry_wine.png' },
    raspberry_wine: { name: 'farm.itemNames.raspberryWine', texture: 'raspberry_wine.png' },
    sauerkraut: { name: 'farm.itemNames.sauerkraut', texture: 'sauerkraut.png' },
    bread: { name: 'farm.itemNames.bread', texture: 'bread.png' },
    blackberry_wine: { name: 'farm.itemNames.blackberryWine', texture: 'blackberry_wine.png' },
};

const FARM_COLLECTION_PRODUCT_IDS = [
    'strawberry_pie',
    'harvest_wreath',
    'strawberry_liqueur',
    'pineapple_pizza',
    'pineapple_rum',
    'pastoral_painting',
];

const normalizeTextureId = (value: string | null | undefined) =>
    (value || '')
        .trim()
        .toLowerCase()
        .replace(/^ec_farm_/, '')
        .replace(/^ecfarm_/, '')
        .replace(/[^a-z0-9]+/g, '_')
        .replace(/^_+|_+$/g, '');

const normalizeFarmProductId = (value: string | null | undefined) =>
    normalizeTextureId(value).replace(/^(?:farm_|product_|s1_house_|house_|s1_)+/, '');

const getFarmProductDefinition = (itemId: string | null | undefined) => {
    const normalizedId = normalizeFarmProductId(itemId);
    for (const [id, definition] of Object.entries(FARM_PRODUCT_DEFINITIONS)) {
        if (normalizedId === id || definition.aliases?.includes(normalizedId)) return definition;
    }
    return undefined;
};

const toCropTextureId = (cropId: string | null | undefined) => {
    const normalized = normalizeTextureId(cropId);
    if (!normalized) return '';
    if (normalized.startsWith('crop_') || normalized.startsWith('bush_')) return normalized;
    return `crop_${normalized}`;
};

const cropGrowthTextureUrl = (slot: FarmSlot, state = normalizeSlotState(slot)) => {
    const cropId = normalizeTextureId(slot.cropId);
    if (!cropId || state === 'empty' || state === 'locked') return '';
    const isBush = TEXTURED_BUSHES.has(cropId);
    if (!isBush && !TEXTURED_CROPS.has(cropId)) return '';
    const prefix = isBush ? `bush_${cropId}` : `crop_${cropId}`;
    const maxStage = isBush
        ? 3
        : [
                'cucumber',
                'grapes',
                'kiwis',
                'parsnip',
                'peas',
                'radish',
                'rutabaga',
                'sweet_potato',
                'tomato',
                'turnip',
            ].includes(cropId)
          ? 5
          : 4;
    const stage = state === 'mature' || state === 'overmature' ? maxStage : Math.min(2, maxStage);
    return textureUrl(`crops/block_growth_textures/${prefix}_stage${stage}.png`);
};

const cropItemTextureUrl = (
    cropId: string | null | undefined,
    itemId?: string | null,
    kind?: InventoryGroup['items'][number]['kind']
) => {
    const product = getFarmProductDefinition(itemId);
    if (product) return textureUrl(`products/item_icons/${product.texture}`);
    const normalizedItem = normalizeTextureId(itemId);
    const normalizedCrop = toCropTextureId(cropId);
    const cropKey = normalizedCrop.replace(/^crop_/, '').replace(/^bush_/, '');
    const hasCropTexture = TEXTURED_CROPS.has(cropKey) || TEXTURED_BUSHES.has(cropKey);
    if (kind === 'seed') {
        if (cropKey && TEXTURED_BUSHES.has(cropKey))
            return textureUrl(`crops/item_textures/bush_${cropKey}_seeds.png`);
        if (
            normalizedItem &&
            (normalizedItem.endsWith('_trellis_seeds') || normalizedItem.endsWith('_seeds'))
        ) {
            return textureUrl(`crops/item_textures/${normalizedItem}.png`);
        }
        return hasCropTexture && normalizedCrop
            ? textureUrl(`crops/item_textures/${normalizedCrop}_seeds.png`)
            : '';
    }
    if (
        normalizedItem.startsWith('bush_') &&
        TEXTURED_BUSHES.has(normalizedItem.replace(/^bush_/, ''))
    )
        return textureUrl(`crops/item_textures/${normalizedItem}.png`);
    if (cropKey && TEXTURED_BUSHES.has(cropKey))
        return textureUrl(`crops/item_textures/bush_${cropKey}.png`);
    return hasCropTexture && normalizedCrop
        ? textureUrl(`crops/item_textures/${normalizedCrop}.png`)
        : '';
};

const supportItemTextureUrl = (itemId: string | null | undefined) => {
    const product = getFarmProductDefinition(itemId);
    if (product) return textureUrl(`products/item_icons/${product.texture}`);
    const normalized = normalizeTextureId(itemId);
    if (!normalized) return '';
    if (normalized.startsWith('coal_daily')) return textureUrl('facilities/item_icons/coal.png');
    if (TEXTURED_SUPPORT_ITEMS.has(normalized))
        return textureUrl(`facilities/item_icons/${normalized}.png`);
    if (TEXTURED_SUPPORT_ITEMS.has(`placeable_${normalized}`))
        return textureUrl(`facilities/item_icons/placeable_${normalized}.png`);
    return '';
};

const soilTextureUrl =
    textureUrl('soil/block_textures/soil_fertile_top.png') ||
    textureUrl('soil/block_textures/soil_normal_top.png');

const FARM_FACILITIES: FarmFacilityDefinition[] = [
    {
        id: 'oven',
        itemIds: ['placeable_oven', 'oven'],
        name: 'farm.itemNames.placeableOven',
        icon: 'facilities/item_icons/placeable_oven.png',
    },
    {
        id: 'grinder',
        itemIds: ['placeable_grinder', 'grinder'],
        name: 'farm.itemNames.placeableGrinder',
        icon: 'facilities/item_icons/placeable_grinder.png',
    },
    {
        id: 'brewery',
        itemIds: ['placeable_brewery', 'brewery'],
        name: 'farm.itemNames.placeableBrewery',
        icon: 'facilities/item_icons/placeable_brewery.png',
    },
    {
        id: 'alchemy',
        itemIds: ['placeable_alchemy', 'alchemy'],
        name: 'farm.itemNames.placeableAlchemy',
        icon: 'facilities/item_icons/placeable_alchemy.png',
    },
    {
        id: 'stirring',
        itemIds: ['placeable_stirring', 'stirring'],
        name: 'farm.itemNames.placeableStirring',
        icon: 'facilities/item_icons/placeable_stirring.png',
    },
    {
        id: 'workbench',
        itemIds: ['placeable_workbench', 'workbench'],
        name: 'farm.itemNames.placeableWorkbench',
        icon: 'facilities/item_icons/placeable_workbench.png',
    },
    {
        id: 'straw_burn_pit',
        itemIds: ['placeable_straw_burn_pit', 'straw_burn_pit'],
        name: 'farm.itemNames.placeableStrawBurnPit',
        icon: 'facilities/item_icons/placeable_straw_burn_pit.png',
    },
    {
        id: 'watering_can',
        itemIds: ['watering_can', 'reinforced_watering_can'],
        name: 'farm.itemNames.wateringCan',
        icon: 'facilities/item_icons/watering_can.png',
    },
    {
        id: 'scarecrow',
        itemIds: [
            'scarecrow_core_standard',
            'scarecrow_core_t1',
            'scarecrow_core_t2',
            'scarecrow_core_t3',
        ],
        name: 'farm.itemNames.scarecrowCoreT3',
        icon: 'facilities/item_icons/scarecrow_core_t3.png',
    },
];
const CROP_NAMES: Record<string, string> = {
    WHEAT: 'farm.crops.WHEAT',
    CARROT: 'farm.crops.CARROT',
    POTATO: 'farm.crops.POTATO',
    BEETROOT: 'farm.crops.BEETROOT',
    LETTUCE: 'farm.crops.LETTUCE',
    TURNIP: 'farm.crops.TURNIP',
    RADISH: 'farm.crops.RADISH',
    NETHER_WART: 'farm.crops.NETHER_WART',
    SWEET_POTATO: 'farm.crops.SWEET_POTATO',
    BAMBOO_SHOOT: 'farm.crops.BAMBOO_SHOOT',
    BROCCOLI: 'farm.crops.BROCCOLI',
    CABBAGE: 'farm.crops.CABBAGE',
    CAULIFLOWER: 'farm.crops.CAULIFLOWER',
    PARSNIP: 'farm.crops.PARSNIP',
    BLUEBERRY: 'farm.crops.BLUEBERRY',
    RUTABAGA: 'farm.crops.RUTABAGA',
    RASPBERRY: 'farm.crops.RASPBERRY',
    BLACKBERRY: 'farm.crops.BLACKBERRY',
    CRANBERRY: 'farm.crops.CRANBERRY',
    ELDERBERRY: 'farm.crops.ELDERBERRY',
    RHUBARB: 'farm.crops.RHUBARB',
    COFFEE: 'farm.crops.COFFEE',
    CUCUMBER: 'farm.crops.CUCUMBER',
    EGGPLANT: 'farm.crops.EGGPLANT',
    GRAPES: 'farm.crops.GRAPES',
    KIWIS: 'farm.crops.KIWIS',
    PEAS: 'farm.crops.PEAS',
    PINEAPPLE: 'farm.crops.PINEAPPLE',
    STRAWBERRY: 'farm.crops.STRAWBERRY',
    TEA: 'farm.crops.TEA',
    TOMATO: 'farm.crops.TOMATO',
    SPINACH: 'farm.crops.SPINACH',
};

const FARM_ITEM_NAME_FALLBACKS: Record<string, string> = {
    coal: 'farm.itemNames.coal',
    coal_daily: 'farm.itemNames.coalDaily',
    fertilizer: 'farm.itemNames.fertilizer',
    flour: 'farm.itemNames.flour',
    reinforced_watering_can: 'farm.itemNames.reinforcedWateringCan',
    ripen_powder: 'farm.itemNames.ripenPowder',
    scarecrow_core_standard: 'farm.itemNames.scarecrowCoreStandard',
    scarecrow_core_t1: 'farm.itemNames.scarecrowCoreT1',
    scarecrow_core_t2: 'farm.itemNames.scarecrowCoreT2',
    scarecrow_core_t3: 'farm.itemNames.scarecrowCoreT3',
    straw: 'farm.itemNames.straw',
    sugar: 'farm.itemNames.sugar',
    watering_can: 'farm.itemNames.wateringCan',
    wood: 'farm.itemNames.wood',
    placeable_alchemy: 'farm.itemNames.placeableAlchemy',
    placeable_brewery: 'farm.itemNames.placeableBrewery',
    placeable_calf: 'farm.itemNames.placeableCalf',
    placeable_chick: 'farm.itemNames.placeableChick',
    placeable_grinder: 'farm.itemNames.placeableGrinder',
    placeable_oven: 'farm.itemNames.placeableOven',
    placeable_stirring: 'farm.itemNames.placeableStirring',
    placeable_straw_burn_pit: 'farm.itemNames.placeableStrawBurnPit',
    placeable_workbench: 'farm.itemNames.placeableWorkbench',
};

const FARM_ACTION_NAMES: Record<string, string> = {
    buy_seed: 'farm.actions.buySeed',
    buy_fertilizer: 'farm.actions.buyFertilizer',
    plant: 'farm.actions.plant',
    water: 'farm.actions.water',
    harvest: 'farm.actions.harvest',
    fertilize: 'farm.actions.fertilize',
    upgrade_plot: 'farm.actions.upgradePlot',
    upgrade_scarecrow: 'farm.actions.upgradeScarecrow',
};

const STATE_LABEL_KEYS: Record<string, string> = {
    empty: 'states.empty',
    growing: 'states.growing',
    mature: 'states.mature',
    overmature: 'states.overmature',
    locked: 'states.locked',
};

const farmProfileLang = (key: string, params?: { [key: string]: string | number }) =>
    playerRecordLang(`farmProfile.${key}`, params);

const stateLabel = (state: string) => farmProfileLang(STATE_LABEL_KEYS[state] || `states.${state}`);

const cropName = (id: string | null | undefined) => {
    if (!id) return farmProfileLang('fallback.emptyCrop');
    const normalizedId = normalizeTextureId(id).toUpperCase();
    if (CROP_NAMES[normalizedId]) return playerRecordLang(CROP_NAMES[normalizedId]);
    return normalizedId.toLowerCase().replace(/_/g, ' ');
};

const farmActionName = (action: string | null | undefined) =>
    action
        ? FARM_ACTION_NAMES[action]
            ? playerRecordLang(FARM_ACTION_NAMES[action])
            : action
        : farmProfileLang('fallback.noAction');

const farmProductName = (itemId: string | null | undefined) => {
    const product = getFarmProductDefinition(itemId);
    return product ? playerRecordLang(product.name) : '';
};

const farmItemName = (itemId: string | null | undefined) => {
    if (!itemId) return '';
    const productName = farmProductName(itemId);
    if (productName) return productName;
    const normalizedItemId = normalizeTextureId(itemId);
    if (normalizedItemId.startsWith('coal_daily'))
        return playerRecordLang('farm.itemNames.coalDaily');
    if (FARM_ITEM_NAME_FALLBACKS[normalizedItemId])
        return playerRecordLang(FARM_ITEM_NAME_FALLBACKS[normalizedItemId]);
    if (normalizedItemId.endsWith('_seed')) {
        const cropId = normalizedItemId.slice(0, -'_seed'.length);
        return `${cropName(cropId)}${playerRecordLang('farm.seedSuffix')}`;
    }
    return normalizedItemId.replace(/_/g, ' ');
};

const facilityKey = (value: string | null | undefined) =>
    normalizeTextureId(value)
        .replace(/^(?:farm_|s1_house_|house_|s1_)+/, '')
        .replace(/^placeable_/, '');

const facilityMatches = (facility: FarmFacilityDefinition, rawId: string | null | undefined) => {
    const normalized = normalizeTextureId(rawId);
    if (!normalized) return false;
    const keys = new Set([facility.id, ...facility.itemIds].map(facilityKey));
    return keys.has(facilityKey(normalized));
};

const readFacilityId = (facility: FarmFacilitySummary) =>
    String(facility.facilityId ?? facility.itemId ?? facility.id ?? '');

const buildFacilityViews = (farmData: CompleteFarmSummary): FarmFacilityView[] => {
    const apiFacilities = Array.isArray(farmData.facilities) ? farmData.facilities : [];
    return FARM_FACILITIES.map(facility => {
        const apiFacility = apiFacilities.find(item =>
            facilityMatches(facility, readFacilityId(item))
        );
        const apiCount = Number(apiFacility?.count || 0);
        const wateringCanOwned = facility.id === 'watering_can' && farmData.wateringCan.available;
        const scarecrowOwned =
            facility.id === 'scarecrow' && (farmData.player.scarecrowLevel || 0) > 0;
        const owned = Boolean(apiFacility?.owned || wateringCanOwned || scarecrowOwned);
        return {
            ...facility,
            count: wateringCanOwned ? farmData.wateringCan.count : apiCount,
            owned,
            level:
                typeof apiFacility?.level === 'number'
                    ? apiFacility.level
                    : facility.id === 'scarecrow'
                      ? farmData.player.scarecrowLevel
                      : undefined,
            installed: Boolean(apiFacility?.installed),
            iconUrl: textureUrl(facility.icon),
        };
    });
};

const buildFarmCollectionViews = (farmData: CompleteFarmSummary): FarmCollectionView[] => {
    return FARM_COLLECTION_PRODUCT_IDS.map(id => {
        const definition = FARM_PRODUCT_DEFINITIONS[id];
        const archiveItem = farmData.archive.data.find(
            item => normalizeTextureId(item.archiveItemId) === id
        );
        return {
            id,
            ...definition,
            owned: Boolean(archiveItem),
            firstObtainedAt: archiveItem?.firstObtainedAt ?? null,
            iconUrl: textureUrl(`products/item_icons/${definition.texture}`),
        };
    });
};

const formatFarmCount = (count: number) =>
    Number.isInteger(count) ? String(count) : count.toFixed(2);

const getAvatarUrl = (ecid: string, size = 128) =>
    `${BACKEND_DOMAIN}/ec/gamedata/avatar?ecid=${encodeURIComponent(ecid)}&frame=true&size=${size}`;

const formatDateTime = (value: string | null | undefined) =>
    value
        ? new Date(value).toLocaleString('zh-CN', {
              month: '2-digit',
              day: '2-digit',
              hour: '2-digit',
              minute: '2-digit',
          })
        : '-';

const normalizeSlotState = (slot: FarmSlot): string => {
    if (slot.state === 'locked') return 'locked';
    if (slot.isOverripe || slot.state === 'overmature') return 'overmature';
    if (slot.isMature || slot.state === 'mature') return 'mature';
    if (slot.cropId) return 'growing';
    return slot.state || 'empty';
};

const countCrop = (slots: FarmSlot[], cropId: string) =>
    slots.filter(slot => slot.cropId === cropId).length;

const isCompleteFarmSummary = (farmData: FarmSummary | null): farmData is CompleteFarmSummary =>
    Boolean(
        farmData?.player &&
        farmData.inventory &&
        Array.isArray(farmData.inventory.products) &&
        Array.isArray(farmData.inventory.seeds) &&
        Array.isArray(farmData.inventory.others) &&
        Array.isArray(farmData.slots) &&
        farmData.slotTotals &&
        Array.isArray(farmData.recentFcSpends)
    );

const buildFarmTitleByKey = (key: string): FarmTitle => ({
    name: farmProfileLang(`titles.${key}.name`),
    reason: farmProfileLang(`titles.${key}.reason`),
});

const buildFarmTitle = (farmData: CompleteFarmSummary): FarmTitle => {
    const { player, inventory, slotTotals, slots } = farmData;
    const total = slotTotals.total || player.plotSlotCount || slots.length;
    const fertilizerCount = inventory.others
        .filter(item => item.itemId === 'fertilizer')
        .reduce((sum, item) => sum + item.count, 0);

    if (countCrop(slots, 'POTATO') >= 30) return buildFarmTitleByKey('potatoTycoon');
    if ((slotTotals.overmature || 0) >= 20) return buildFarmTitleByKey('overripeArtist');
    if (total > 0 && (slotTotals.empty || 0) === 0) return buildFarmTitleByKey('perfectFarmer');
    if ((player.fc || 0) >= 100000) return buildFarmTitleByKey('richFarmer');
    if ((player.fc || 0) < 500) return buildFarmTitleByKey('brokeFarmer');
    if (fertilizerCount >= 50) return buildFarmTitleByKey('fertilizerDealer');
    if ((player.scarecrowLevel || 0) <= 0) return buildFarmTitleByKey('unguardedFarm');
    if ((slotTotals.empty || 0) >= 10) return buildFarmTitleByKey('slackingFarmer');
    return buildFarmTitleByKey('littleFarmer');
};

const buildPersona = (farmData: CompleteFarmSummary): FarmPersona => {
    const { player, inventory, slotTotals, slots } = farmData;
    const total = slotTotals.total || player.plotSlotCount || slots.length;
    const potato = countCrop(slots, 'POTATO');
    const products = inventory.products.reduce((sum, item) => sum + item.count, 0);
    const seeds = inventory.seeds.reduce((sum, item) => sum + item.count, 0);

    if (potato >= Math.max(10, total * 0.6)) {
        return {
            name: farmProfileLang('personas.potato.name'),
            body: farmProfileLang('personas.potato.body', { count: potato }),
        };
    }
    if ((slotTotals.overmature || 0) >= Math.max(5, total * 0.35)) {
        return {
            name: farmProfileLang('personas.slacking.name'),
            body: farmProfileLang('personas.slacking.body', { count: slotTotals.overmature || 0 }),
        };
    }
    if (total > 0 && (slotTotals.empty || 0) === 0 && (slotTotals.growing || 0) > total * 0.5) {
        return {
            name: farmProfileLang('personas.grinder.name'),
            body: farmProfileLang('personas.grinder.body'),
        };
    }
    if ((player.fc || 0) >= 50000 && (slotTotals.empty || 0) <= 3) {
        return {
            name: farmProfileLang('personas.planner.name'),
            body: farmProfileLang('personas.planner.body'),
        };
    }
    if (products >= 80) {
        return {
            name: farmProfileLang('personas.warehouse.name'),
            body: farmProfileLang('personas.warehouse.body', { count: formatFarmCount(products) }),
        };
    }
    if (seeds >= 30) {
        return {
            name: farmProfileLang('personas.collector.name'),
            body: farmProfileLang('personas.collector.body', { count: formatFarmCount(seeds) }),
        };
    }
    return {
        name: farmProfileLang('personas.relaxed.name'),
        body: farmProfileLang('personas.relaxed.body'),
    };
};

const buildBattleReport = (farmData: CompleteFarmSummary) => {
    const recent = farmData.recentFcSpends || [];
    const waterCount = recent.filter(item => item.actionName === 'water').length;
    const fcCost = recent.reduce((sum, item) => sum + Math.abs(item.cost), 0);
    const last = recent[0];
    const mature = farmData.slotTotals.mature || 0;
    const overmature = farmData.slotTotals.overmature || 0;
    const fcIncome = Math.max(0, Number((farmData as any).todayFcIncome ?? 0));
    const title =
        overmature >= 10
            ? farmProfileLang('report.titles.potatoCrisis')
            : mature >= 10
              ? farmProfileLang('report.titles.harvestWindow')
              : waterCount >= 5
                ? farmProfileLang('report.titles.waterWorker')
                : farmProfileLang('report.titles.stableGrowth');
    const verdict =
        overmature > 0
            ? farmProfileLang('report.overripeVerdict', { count: overmature })
            : mature > 0
              ? farmProfileLang('report.matureVerdict', { count: mature })
              : farmProfileLang('report.idleVerdict');
    const lastActionName = farmActionName(last?.actionName);
    const lastItem = farmItemName(last?.itemId);

    return {
        waterCount,
        fcCost,
        fcIncome,
        mature,
        overmature,
        lastAction: last
            ? farmProfileLang('report.lastAction', {
                  action: lastItem ? `${lastActionName} (${lastItem})` : lastActionName,
                  time: formatDateTime(last.spentAt),
              })
            : farmProfileLang('report.noRecentAction'),
        title,
        verdict,
    };
};

const getFarmStatusText = (farmData: CompleteFarmSummary, title: FarmTitle) => {
    const over = farmData.slotTotals.overmature || 0;
    const mature = farmData.slotTotals.mature || 0;
    if ((farmData.player.scarecrowLevel || 0) <= 0)
        return farmProfileLang('status.scarecrowMissing');
    if (over > 0) return farmProfileLang('status.overripe', { count: over, title: title.name });
    if (mature > 0) return farmProfileLang('status.mature', { count: mature });
    return farmProfileLang('status.growing');
};

const inventoryCropId = (item: FarmInventorySummary['others'][number]) => {
    const normalizedCrop = normalizeTextureId(item.cropId);
    if (normalizedCrop) return normalizedCrop;
    const normalizedItem = normalizeTextureId(item.itemId)
        .replace(/^crop_/, '')
        .replace(/^bush_/, '');
    return TEXTURED_CROPS.has(normalizedItem) || TEXTURED_BUSHES.has(normalizedItem)
        ? normalizedItem
        : '';
};

const isFarmProduct = (item: FarmInventorySummary['others'][number]) =>
    item.category === 'product' || Boolean(getFarmProductDefinition(item.itemId));

const buildInventoryGroups = (farmData: CompleteFarmSummary): InventoryGroup[] => {
    const otherProducts = farmData.inventory.others.filter(
        item => inventoryCropId(item) || isFarmProduct(item)
    );
    const otherTools = farmData.inventory.others.filter(
        item => !inventoryCropId(item) && !isFarmProduct(item)
    );

    return [
        {
            key: 'products',
            title: farmProfileLang('inventory.products'),
            items: [
                ...farmData.inventory.products
                    .filter(item => item.count >= 1)
                    .map(item => ({
                        id: item.itemId,
                        cropId: item.cropId,
                        name: farmProductName(item.itemId) || cropName(item.cropId || item.itemId),
                        count: item.count,
                        kind: 'product' as const,
                    })),
                ...otherProducts.map(item => {
                    const cropId = inventoryCropId(item) || item.cropId;
                    return {
                        id: item.itemId,
                        cropId,
                        name: farmProductName(item.itemId) || cropName(cropId || item.itemId),
                        count: item.count,
                        kind: 'product' as const,
                    };
                }),
            ],
            empty: farmProfileLang('inventory.emptyProducts'),
        },
        {
            key: 'seeds',
            title: farmProfileLang('inventory.seeds'),
            items: farmData.inventory.seeds.map(item => ({
                id: item.itemId,
                cropId: item.cropId,
                name: cropName(item.cropId || item.itemId.replace(/_seeds?$/, '')),
                count: item.count,
                kind: 'seed',
            })),
            empty: farmProfileLang('inventory.emptySeeds'),
        },
        {
            key: 'tools',
            title: farmProfileLang('inventory.tools'),
            items: otherTools.map(item => ({
                id: item.itemId,
                cropId: item.cropId,
                name: farmItemName(item.itemId),
                count: item.count,
                kind: 'tool',
            })),
            empty: farmProfileLang('inventory.emptyTools'),
        },
    ];
};

const buildInventoryCells = (items: InventoryGroup['items'], minSlots = 12): InventoryCell[] => {
    const slotCount = Math.max(minSlots, Math.ceil(Math.max(items.length, 1) / 6) * 6);
    return Array.from({ length: slotCount }, (_, index) => items[index] ?? null);
};

const downloadDataUrl = (dataUrl: string, filename: string) => {
    const link = document.createElement('a');
    link.href = dataUrl;
    link.download = filename;
    link.click();
};

const drawRoundRect = (
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    width: number,
    height: number,
    radius: number
) => {
    const r = Math.min(radius, width / 2, height / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + width - r, y);
    ctx.quadraticCurveTo(x + width, y, x + width, y + r);
    ctx.lineTo(x + width, y + height - r);
    ctx.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
    ctx.lineTo(x + r, y + height);
    ctx.quadraticCurveTo(x, y + height, x, y + height - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
};

const fillRoundRect = (
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    width: number,
    height: number,
    radius: number,
    fill: string
) => {
    drawRoundRect(ctx, x, y, width, height, radius);
    ctx.fillStyle = fill;
    ctx.fill();
};

const strokeRoundRect = (
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    width: number,
    height: number,
    radius: number,
    stroke: string,
    lineWidth = 4
) => {
    drawRoundRect(ctx, x, y, width, height, radius);
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lineWidth;
    ctx.stroke();
};

const drawWrappedText = (
    ctx: CanvasRenderingContext2D,
    text: string,
    x: number,
    y: number,
    maxWidth: number,
    lineHeight: number,
    maxLines: number
) => {
    let line = '';
    let lineCount = 0;
    for (const char of text) {
        const nextLine = line + char;
        if (ctx.measureText(nextLine).width > maxWidth && line) {
            ctx.fillText(line, x, y + lineCount * lineHeight);
            line = char;
            lineCount += 1;
            if (lineCount >= maxLines) return;
        } else {
            line = nextLine;
        }
    }
    if (line && lineCount < maxLines) {
        ctx.fillText(line, x, y + lineCount * lineHeight);
    }
};

const loadCanvasImage = (src: string) =>
    new Promise<HTMLImageElement>((resolve, reject) => {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => resolve(img);
        img.onerror = reject;
        img.src = src;
    });

const drawShareIsland = async (
    ctx: CanvasRenderingContext2D,
    slots: FarmSlot[],
    x: number,
    y: number,
    width: number,
    height: number
) => {
    const visibleSlots = slots.slice(0, 15);
    const cols = 5;
    const tile = 47;
    const gap = 9;
    const plotX = x + 72;
    const plotY = y + 74;
    const cropImages = await Promise.all(
        visibleSlots.map(async slot => {
            const url = cropGrowthTextureUrl(slot, normalizeSlotState(slot));
            if (!url) return null;
            try {
                return await loadCanvasImage(url);
            } catch {
                return null;
            }
        })
    );
    let farmerImage: HTMLImageElement | null = null;
    let soilImage: HTMLImageElement | null = null;
    try {
        farmerImage = await loadCanvasImage(textureUrl('farmer_npc.png'));
    } catch {
        farmerImage = null;
    }
    try {
        soilImage = await loadCanvasImage(soilTextureUrl);
    } catch {
        soilImage = null;
    }

    ctx.save();
    ctx.imageSmoothingEnabled = false;
    fillRoundRect(ctx, x + 42, y + height - 30, width - 84, 24, 18, 'rgba(31, 52, 37, 0.28)');
    fillRoundRect(ctx, x + 36, y + 42, width - 72, height - 48, 18, '#6f4a2d');
    fillRoundRect(ctx, x + 36, y + 30, width - 72, height - 60, 18, '#78b85b');
    strokeRoundRect(
        ctx,
        x + 64,
        y + 56,
        width - 128,
        height - 110,
        10,
        'rgba(62, 112, 49, 0.42)',
        5
    );
    fillRoundRect(
        ctx,
        plotX - 18,
        plotY - 18,
        5 * tile + 4 * gap + 36,
        3 * tile + 2 * gap + 36,
        12,
        'rgba(76, 117, 55, 0.28)'
    );
    strokeRoundRect(
        ctx,
        plotX - 18,
        plotY - 18,
        5 * tile + 4 * gap + 36,
        3 * tile + 2 * gap + 36,
        12,
        'rgba(86, 57, 36, 0.28)',
        4
    );

    visibleSlots.forEach((slot, index) => {
        const sx = plotX + (index % cols) * (tile + gap);
        const sy = plotY + Math.floor(index / cols) * (tile + gap);
        const state = normalizeSlotState(slot);
        const base = state === 'locked' ? '#6f7774' : '#8f6138';
        fillRoundRect(ctx, sx, sy, tile, tile, 8, base);
        if (state !== 'locked' && soilImage) {
            ctx.save();
            drawRoundRect(ctx, sx, sy, tile, tile, 8);
            ctx.clip();
            ctx.drawImage(soilImage, sx, sy, tile, tile);
            ctx.restore();
        }
        ctx.fillStyle = 'rgba(60, 38, 23, 0.26)';
        ctx.fillRect(sx + 4, sy + tile - 8, tile - 8, 5);
        if (state === 'mature') {
            strokeRoundRect(
                ctx,
                sx - 2,
                sy - 2,
                tile + 4,
                tile + 4,
                10,
                'rgba(94, 229, 107, 0.46)',
                4
            );
        }
        const cropImage = cropImages[index];
        if (cropImage) {
            ctx.drawImage(cropImage, sx - 3, sy - 5, tile + 6, tile + 6);
        }
        if ((slot.stolenRatio || 0) > 0) {
            ctx.fillStyle = '#ff4d4f';
            ctx.fillRect(sx + tile - 13, sy, 13, 13);
        }
    });

    fillRoundRect(ctx, x + width - 224, y + height - 74, 92, 20, 18, '#d1a35f');
    fillRoundRect(ctx, x + width - 196, y + height - 40, 66, 12, 18, 'rgba(48, 44, 30, 0.18)');
    if (farmerImage) {
        ctx.drawImage(farmerImage, x + width - 204, y + 88, 100, 126);
    }
    ctx.restore();
};

const FarmSummaryPanel: React.FC<FarmSummaryPanelProps> = ({ farmData, loading, player }) => {
    const { isDark, customTheme, isCustomThemeActive } = useTheme();
    const screens = useBreakpoint();
    const isMobile = !screens.md;
    const palette = CUSTOM_THEME_PALETTES.blackOrange;
    const isBO = isCustomThemeActive && customTheme === 'blackOrange';
    const shellRef = useRef<HTMLDivElement>(null);
    const [detailsOpen, setDetailsOpen] = useState(false);
    const [selectedSlot, setSelectedSlot] = useState<FarmSlot | null>(null);
    const [shareOpen, setShareOpen] = useState(false);
    const [shareUrl, setShareUrl] = useState<string | null>(null);
    const [shareLoading, setShareLoading] = useState(false);
    const { message: messageApi } = App.useApp();
    const textMuted = isBO ? palette.textMuted : isDark ? 'rgba(255,255,255,0.48)' : '#76836f';

    const completeFarmData = useMemo(
        () => (isCompleteFarmSummary(farmData) ? farmData : null),
        [farmData]
    );
    const slots = completeFarmData?.slots || [];
    const title = useMemo(
        () => (completeFarmData ? buildFarmTitle(completeFarmData) : null),
        [completeFarmData]
    );
    const persona = useMemo(
        () => (completeFarmData ? buildPersona(completeFarmData) : null),
        [completeFarmData]
    );
    const report = useMemo(
        () => (completeFarmData ? buildBattleReport(completeFarmData) : null),
        [completeFarmData]
    );
    const inventoryGroups = useMemo(
        () => (completeFarmData ? buildInventoryGroups(completeFarmData) : []),
        [completeFarmData]
    );
    const facilityViews = useMemo(
        () => (completeFarmData ? buildFacilityViews(completeFarmData) : []),
        [completeFarmData]
    );
    const collectionViews = useMemo(
        () => (completeFarmData ? buildFarmCollectionViews(completeFarmData) : []),
        [completeFarmData]
    );

    if (loading) {
        return (
            <DataCard title={playerRecordLang('farm.title')}>
                <div style={{ height: 180 }} />
            </DataCard>
        );
    }

    if (!completeFarmData || !title || !persona || !report) {
        return (
            <DataCard title={playerRecordLang('farm.title')}>
                <EmptyDataState message={playerRecordLang('farm.noData')} />
            </DataCard>
        );
    }

    const p = completeFarmData.player;
    const totals = completeFarmData.slotTotals;
    const totalSlots = totals.total || p.plotSlotCount || slots.length;
    const activeSlots = Math.max(0, totalSlots - (totals.empty || 0));
    const progressPct = totalSlots > 0 ? Math.round((activeSlots / totalSlots) * 100) : 0;
    const playerName =
        player?.name || completeFarmData.ecid || farmProfileLang('fallback.unknownPlayer');
    const avatarUrl = getAvatarUrl(player?.ecid || completeFarmData.ecid, 96);
    const scarecrowText =
        p.scarecrowLevel > 0
            ? farmProfileLang('fallback.scarecrowWorking', { level: p.scarecrowLevel })
            : farmProfileLang('fallback.scarecrowOffDuty');
    const statusText = getFarmStatusText(completeFarmData, title);
    const plotStage = p.plotStageName || `S${p.plotStage || '-'}`;
    const heroEyebrow = farmProfileLang('ui.eyebrow');
    const personaExtra = farmProfileLang('ui.personaCardExtra');
    const inventoryExtra = farmProfileLang('ui.inventoryExtra');

    const generateShareCard = async () => {
        setShareLoading(true);
        try {
            const canvas = document.createElement('canvas');
            canvas.width = 1080;
            canvas.height = 1440;
            const ctx = canvas.getContext('2d');
            if (!ctx) throw new Error('Canvas not available');

            const sky = isDark ? '#20313a' : '#88d9ff';
            const grass = isDark ? '#314434' : '#aee982';
            const ink = isDark ? '#eff8dc' : '#26351f';
            const muted = isDark ? '#c8d2b4' : '#5f7154';
            const panel = isDark ? '#26352e' : '#fff8dc';
            const panelSoft = isDark ? '#314337' : '#f3f8df';
            const border = isDark ? '#7da36a' : '#547b3e';

            ctx.fillStyle = sky;
            ctx.fillRect(0, 0, 1080, 1440);
            ctx.fillStyle = isDark ? '#2a3d44' : '#bdefff';
            for (let i = 0; i < 8; i += 1) {
                ctx.fillRect((i * 173) % 1080, 76 + (i % 3) * 68, 86, 22);
                ctx.fillRect((i * 173 + 34) % 1080, 56 + (i % 3) * 68, 92, 22);
            }
            ctx.fillStyle = grass;
            ctx.fillRect(0, 930, 1080, 510);
            ctx.fillStyle = isDark ? '#3f6540' : '#78cf66';
            for (let i = 0; i < 72; i += 1) {
                ctx.fillRect((i * 67) % 1080, 958 + ((i * 41) % 420), 30, 16);
            }

            fillRoundRect(ctx, 78, 80, 924, 1180, 28, panel);
            strokeRoundRect(ctx, 78, 80, 924, 1180, 28, border, 8);

            fillRoundRect(ctx, 156, 42, 768, 116, 8, '#8b5a2b');
            fillRoundRect(ctx, 176, 62, 728, 76, 4, '#d18f3c');
            ctx.fillStyle = '#fff4ce';
            ctx.font = '900 48px "Microsoft YaHei", sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText(farmProfileLang('share.farmTitle', { name: playerName }), 540, 113);

            fillRoundRect(ctx, 130, 194, 820, 192, 18, panelSoft);

            try {
                const img = new Image();
                img.crossOrigin = 'anonymous';
                await new Promise<void>((resolve, reject) => {
                    img.onload = () => resolve();
                    img.onerror = reject;
                    img.src = avatarUrl;
                });
                ctx.save();
                drawRoundRect(ctx, 164, 226, 124, 124, 16);
                ctx.clip();
                ctx.drawImage(img, 164, 226, 124, 124);
                ctx.restore();
            } catch {
                fillRoundRect(ctx, 164, 226, 124, 124, 16, isDark ? '#405348' : '#e6f0cf');
            }

            ctx.textAlign = 'left';
            ctx.fillStyle = ink;
            ctx.font = '900 56px "Microsoft YaHei", sans-serif';
            ctx.fillText(title.name, 318, 267);
            ctx.font = '700 30px "Microsoft YaHei", sans-serif';
            ctx.fillStyle = muted;
            ctx.fillText(
                farmProfileLang('share.heroLine', {
                    level: p.level || 0,
                    stage: plotStage,
                    fc: formatNumber(Math.floor(p.fc || 0)),
                }),
                318,
                316
            );
            ctx.font = '600 24px "Microsoft YaHei", sans-serif';
            drawWrappedText(ctx, title.reason, 318, 354, 560, 30, 1);

            fillRoundRect(ctx, 130, 420, 820, 120, 18, '#3f8a3b');
            ctx.fillStyle = '#f7ffe9';
            ctx.font = '900 50px "Microsoft YaHei", sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText(
                farmProfileLang('share.plotProgress', { active: activeSlots, total: totalSlots }),
                540,
                494
            );

            fillRoundRect(ctx, 130, 582, 390, 188, 16, panelSoft);
            fillRoundRect(ctx, 560, 582, 390, 188, 16, panelSoft);

            ctx.fillStyle = ink;
            ctx.font = '900 32px "Microsoft YaHei", sans-serif';
            ctx.textAlign = 'left';
            ctx.fillText(farmProfileLang('share.persona', { persona: persona.name }), 158, 636);
            ctx.font = '600 25px "Microsoft YaHei", sans-serif';
            ctx.fillStyle = muted;
            drawWrappedText(ctx, persona.body, 158, 684, 330, 34, 2);

            ctx.fillStyle = ink;
            ctx.font = '900 32px "Microsoft YaHei", sans-serif';
            ctx.fillText(report.title, 588, 636);
            ctx.font = '600 25px "Microsoft YaHei", sans-serif';
            ctx.fillStyle = muted;
            drawWrappedText(ctx, report.verdict, 588, 684, 330, 34, 2);

            fillRoundRect(ctx, 130, 812, 820, 338, 18, isDark ? '#213128' : '#e8f4d0');
            ctx.fillStyle = ink;
            ctx.font = '900 32px "Microsoft YaHei", sans-serif';
            ctx.fillText(farmProfileLang('ui.mapTitle'), 158, 868);
            await drawShareIsland(ctx, slots, 130, 890, 820, 270);

            fillRoundRect(ctx, 130, 1184, 820, 50, 12, isDark ? '#3c4d3d' : '#dcedb7');
            ctx.fillStyle = muted;
            ctx.font = '800 24px "Microsoft YaHei", sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText(farmProfileLang('share.brand'), 540, 1218);

            const url = canvas.toDataURL('image/png');
            setShareUrl(url);
            setShareOpen(true);
        } catch {
            messageApi.error(farmProfileLang('share.error'));
        } finally {
            setShareLoading(false);
        }
    };

    return (
        <div ref={shellRef} className={`farm-home farm-home--${isDark ? 'dark' : 'light'}`}>
            <section className="farm-hero">
                <div className="farm-hero__sky" />
                <div className="farm-hero__content">
                    <div className="farm-hero__identity">
                        <Avatar
                            src={avatarUrl}
                            icon={<UserOutlined />}
                            size={isMobile ? 58 : 76}
                            className="farm-hero__avatar"
                        />
                        <div className="farm-hero__copy">
                            {heroEyebrow && <div className="farm-hero__eyebrow">{heroEyebrow}</div>}
                            <h2>{farmProfileLang('ui.farmTitle', { name: playerName })}</h2>
                            <div className="farm-title-board">
                                <span>
                                    {farmProfileLang('ui.titlePrefix', { title: title.name })}
                                </span>
                                <small>{title.reason}</small>
                            </div>
                        </div>
                    </div>

                    <div className="farm-hero__stats">
                        <FarmHeroStat
                            label={farmProfileLang('ui.farmLevel')}
                            value={`Lv.${p.level || 0}`}
                        />
                        <FarmHeroStat label={farmProfileLang('ui.plotStage')} value={plotStage} />
                        <FarmHeroStat
                            label={farmProfileLang('ui.fcBalance')}
                            value={formatNumber(Math.floor(p.fc || 0))}
                        />
                    </div>

                    <div className="farm-hero__main">
                        <FarmIsland slots={slots} onSlotClick={setSelectedSlot} />
                        <div className="farm-hero__panel">
                            <div className="farm-progress-number">
                                {activeSlots} / {totalSlots}
                            </div>
                            <div className="farm-progress-label">
                                {farmProfileLang('ui.plotProgress')}
                            </div>
                            <Progress
                                percent={progressPct}
                                showInfo={false}
                                strokeColor="#5bd85b"
                                trailColor="rgba(255,255,255,0.24)"
                            />
                            <div className="farm-hero__mini">
                                <span>
                                    <ScissorOutlined />{' '}
                                    {farmProfileLang('ui.scarecrow', { status: scarecrowText })}
                                </span>
                                <span>
                                    <CloudOutlined /> {statusText}
                                </span>
                            </div>
                            <div className="farm-hero__actions">
                                <Button
                                    type="primary"
                                    icon={<ShareAltOutlined />}
                                    loading={shareLoading}
                                    onClick={generateShareCard}
                                >
                                    {farmProfileLang('ui.generateCard')}
                                </Button>
                                <Button icon={<EyeOutlined />} onClick={() => setDetailsOpen(true)}>
                                    {farmProfileLang('ui.viewDetails')}
                                </Button>
                            </div>
                        </div>
                    </div>
                </div>
            </section>

            <div className="farm-main-grid">
                <DataCard
                    title={farmProfileLang('ui.personaCardTitle')}
                    extra={personaExtra || undefined}
                >
                    <div className="farm-persona">
                        <div>
                            <span className="farm-card-label">
                                {farmProfileLang('ui.personaLabel')}
                            </span>
                            <strong>{persona.name}</strong>
                        </div>
                        <p>{persona.body}</p>
                    </div>
                </DataCard>

                <DataCard
                    title={farmProfileLang('ui.reportTitle')}
                    extra={farmProfileLang('ui.reportExtra', { title: report.title })}
                >
                    <div className="farm-report">
                        <BattleMetric
                            label={farmProfileLang('ui.waterCount')}
                            value={report.waterCount}
                        />
                        <BattleMetric
                            label={farmProfileLang('ui.fcCost')}
                            value={formatNumber(report.fcCost)}
                        />
                        <BattleMetric
                            label={farmProfileLang('ui.fcIncome')}
                            value={formatNumber(report.fcIncome)}
                        />
                        <BattleMetric
                            label={farmProfileLang('ui.matureSlots')}
                            value={report.mature}
                        />
                        <BattleMetric
                            label={farmProfileLang('ui.overripeSlots')}
                            value={report.overmature}
                            danger={report.overmature > 0}
                        />
                        <div className="farm-report__wide">
                            <span>{farmProfileLang('ui.lastAction')}</span>
                            <strong>{report.lastAction}</strong>
                        </div>
                        <p>{report.verdict}</p>
                    </div>
                </DataCard>

                <DataCard
                    title={farmProfileLang('ui.mapTitle')}
                    extra={farmProfileLang('ui.mapExtra')}
                >
                    <FarmPlotMap
                        slots={slots}
                        totalSlots={totalSlots}
                        onSlotClick={setSelectedSlot}
                    />
                </DataCard>

                <DataCard
                    title={farmProfileLang('ui.inventoryTitle')}
                    extra={inventoryExtra || undefined}
                >
                    <div className="farm-inventory">
                        {inventoryGroups.map(group => (
                            <div key={group.key} className="farm-inventory__group">
                                <div className="farm-inventory__group-head">
                                    <h3>{group.title}</h3>
                                    <span>{group.items.length}</span>
                                </div>
                                <div className="farm-inventory__grid">
                                    {buildInventoryCells(group.items).map((item, index) => {
                                        const itemTexture = item
                                            ? item.kind === 'tool'
                                                ? supportItemTextureUrl(item.id)
                                                : cropItemTextureUrl(
                                                      item.cropId,
                                                      item.id,
                                                      item.kind
                                                  )
                                            : '';
                                        return (
                                            <div
                                                key={`${group.key}-${item?.id ?? 'empty'}-${index}`}
                                                className={`farm-inventory-slot${item ? '' : ' farm-inventory-slot--empty'}`}
                                            >
                                                {item ? (
                                                    <>
                                                        <span
                                                            className={`farm-item-sprite farm-item-sprite--${item.kind}`}
                                                        >
                                                            {itemTexture && (
                                                                <img
                                                                    src={itemTexture}
                                                                    alt=""
                                                                    loading="lazy"
                                                                />
                                                            )}
                                                        </span>
                                                        <strong>{item.name}</strong>
                                                        <small>
                                                            x{formatFarmCount(item.count)}
                                                        </small>
                                                    </>
                                                ) : null}
                                            </div>
                                        );
                                    })}
                                </div>
                                {group.items.length === 0 && (
                                    <div className="farm-empty-note">{group.empty}</div>
                                )}
                            </div>
                        ))}
                    </div>
                </DataCard>

                <DataCard
                    title={farmProfileLang('ui.farmFacilitiesTitle')}
                    extra={farmProfileLang('ui.farmFacilitiesExtra')}
                >
                    <FarmFacilityShelf
                        facilities={facilityViews}
                        sourceAvailable={completeFarmData.facilitiesSourceAvailable}
                        unavailableReason={completeFarmData.facilitiesUnavailableReason}
                    />
                </DataCard>

                <DataCard
                    title={farmProfileLang('ui.collectionTitle')}
                    extra={
                        completeFarmData.archive.sourceAvailable
                            ? farmProfileLang('ui.collectionProgress', {
                                  owned: collectionViews.filter(item => item.owned).length,
                                  total: collectionViews.length,
                              })
                            : farmProfileLang('ui.collectionUnavailable')
                    }
                >
                    <FarmCollectionShelf
                        collections={collectionViews}
                        sourceAvailable={completeFarmData.archive.sourceAvailable}
                        unavailableReason={completeFarmData.archive.unavailableReason}
                    />
                </DataCard>
            </div>

            <Drawer
                title={farmProfileLang('ui.detailMode')}
                placement={isMobile ? 'bottom' : 'right'}
                width={isMobile ? undefined : 720}
                height={isMobile ? '86vh' : undefined}
                open={detailsOpen}
                onClose={() => setDetailsOpen(false)}
            >
                <Table
                    dataSource={slots}
                    rowKey="slotIndex"
                    pagination={{ pageSize: 10, size: 'small' }}
                    size="small"
                    scroll={{ x: 620 }}
                    columns={[
                        {
                            title: '#',
                            dataIndex: 'slotIndex',
                            key: 'idx',
                            width: 58,
                            render: (v: number) => (
                                <span
                                    style={{ fontVariantNumeric: 'tabular-nums', color: textMuted }}
                                >
                                    {v}
                                </span>
                            ),
                        },
                        {
                            title: playerRecordLang('farm.crop'),
                            dataIndex: 'cropId',
                            key: 'crop',
                            render: (v: string | null) => cropName(v),
                        },
                        {
                            title: playerRecordLang('common.status'),
                            key: 'state',
                            render: (_: unknown, record: FarmSlot) => {
                                const state = normalizeSlotState(record);
                                return (
                                    <Tag
                                        color={
                                            state === 'mature'
                                                ? 'success'
                                                : state === 'overmature'
                                                  ? 'warning'
                                                  : state === 'growing'
                                                    ? 'processing'
                                                    : 'default'
                                        }
                                    >
                                        {stateLabel(state)}
                                    </Tag>
                                );
                            },
                        },
                        {
                            title: playerRecordLang('farm.stolen'),
                            dataIndex: 'stolenRatio',
                            key: 'stolen',
                            width: 78,
                            render: (v: number) =>
                                v > 0 ? (
                                    <span style={{ color: '#f5222d' }}>{Math.round(v * 100)}%</span>
                                ) : (
                                    <span style={{ color: textMuted }}>0%</span>
                                ),
                        },
                        {
                            title: playerRecordLang('farm.plantTime'),
                            dataIndex: 'plantTime',
                            key: 'plant',
                            render: (t: string | null) => formatDateTime(t),
                        },
                    ]}
                />
            </Drawer>

            <Modal
                open={!!selectedSlot}
                onCancel={() => setSelectedSlot(null)}
                footer={
                    <Button onClick={() => setSelectedSlot(null)}>
                        {farmProfileLang('ui.ok')}
                    </Button>
                }
                title={
                    selectedSlot
                        ? farmProfileLang('ui.slotArchive', { index: selectedSlot.slotIndex })
                        : undefined
                }
            >
                {selectedSlot && (
                    <div className="farm-slot-modal">
                        <div>
                            <span>{farmProfileLang('ui.crop')}</span>
                            <strong>{cropName(selectedSlot.cropId)}</strong>
                        </div>
                        <div>
                            <span>{farmProfileLang('ui.status')}</span>
                            <strong>{stateLabel(normalizeSlotState(selectedSlot))}</strong>
                        </div>
                        <div>
                            <span>{farmProfileLang('ui.stolenRatio')}</span>
                            <strong>{Math.round((selectedSlot.stolenRatio || 0) * 100)}%</strong>
                        </div>
                        <div>
                            <span>{farmProfileLang('ui.plantTime')}</span>
                            <strong>{formatDateTime(selectedSlot.plantTime)}</strong>
                        </div>
                        <div>
                            <span>{farmProfileLang('ui.matureTime')}</span>
                            <strong>{formatDateTime(selectedSlot.matureTime)}</strong>
                        </div>
                    </div>
                )}
            </Modal>

            <Modal
                open={shareOpen}
                onCancel={() => setShareOpen(false)}
                title={farmProfileLang('share.modalTitle')}
                width={420}
                footer={[
                    <Button key="close" onClick={() => setShareOpen(false)}>
                        {farmProfileLang('share.close')}
                    </Button>,
                    <Button
                        key="download"
                        type="primary"
                        icon={<DownloadOutlined />}
                        disabled={!shareUrl}
                        onClick={() =>
                            shareUrl &&
                            downloadDataUrl(
                                shareUrl,
                                farmProfileLang('share.fileName', { name: playerName })
                            )
                        }
                    >
                        {farmProfileLang('share.download')}
                    </Button>,
                ]}
            >
                {shareUrl && (
                    <img
                        src={shareUrl}
                        alt={farmProfileLang('share.alt')}
                        className="farm-share-preview"
                    />
                )}
            </Modal>
        </div>
    );
};

const FarmHeroStat: React.FC<{ label: string; value: string }> = ({ label, value }) => (
    <div className="farm-hero-stat">
        <span>{label}</span>
        <strong>{value}</strong>
    </div>
);

const BattleMetric: React.FC<{ label: string; value: React.ReactNode; danger?: boolean }> = ({
    label,
    value,
    danger,
}) => (
    <div className={`farm-battle-metric${danger ? ' farm-battle-metric--danger' : ''}`}>
        <span>{label}</span>
        <strong>{value}</strong>
    </div>
);

const FarmIsland: React.FC<{ slots: FarmSlot[]; onSlotClick: (slot: FarmSlot) => void }> = ({
    slots,
    onSlotClick,
}) => {
    const [farmerSwinging, setFarmerSwinging] = useState(false);
    const [farmerSwingKey, setFarmerSwingKey] = useState(0);
    const displaySlots = slots.slice(0, 15);
    const plotCols = 5;
    const plotSize = 54;
    const plotGap = 12;
    const plotStyle = {
        '--farm-island-cols': plotCols,
        '--farm-island-tile': `${plotSize}px`,
        '--farm-island-gap': `${plotGap}px`,
    } as React.CSSProperties;
    const farmerUrl = textureUrl('farmer_npc.png');
    const triggerFarmerSwing = () => {
        setFarmerSwingKey(key => key + 1);
        setFarmerSwinging(true);
    };

    return (
        <div className="farm-island" aria-label={farmProfileLang('ui.islandPreview')}>
            <div className="farm-island__water" />
            <div className="farm-island__scene">
                <div className="farm-island__shadow" />
                <div className="farm-island__base">
                    <div className="farm-island__soil" />
                    <div className="farm-island__grass" />
                    <div className="farm-island__plots" style={plotStyle}>
                        {displaySlots.map(slot => {
                            const state = normalizeSlotState(slot);
                            const cropUrl = cropGrowthTextureUrl(slot, state);
                            return (
                                <button
                                    key={slot.slotIndex}
                                    type="button"
                                    className={`farm-island-tile farm-island-tile--${state}`}
                                    style={
                                        soilTextureUrl
                                            ? ({
                                                  '--farm-soil-texture': `url(${soilTextureUrl})`,
                                              } as React.CSSProperties)
                                            : undefined
                                    }
                                    onClick={() => onSlotClick(slot)}
                                    aria-label={farmProfileLang('ui.slotAria', {
                                        index: slot.slotIndex,
                                    })}
                                >
                                    {cropUrl && <img src={cropUrl} alt="" loading="lazy" />}
                                    <span className="farm-island-tile__mark" />
                                </button>
                            );
                        })}
                    </div>
                    <div className="farm-island__path" />
                    <button
                        type="button"
                        key={farmerSwingKey}
                        className={`farm-island__farmer${farmerSwinging ? ' farm-island__farmer--swinging' : ''}`}
                        onClick={triggerFarmerSwing}
                        onAnimationEnd={event => {
                            if (
                                event.animationName === 'farm-farmer-swing' ||
                                event.animationName === 'farm-farmer-swing-mobile'
                            ) {
                                setFarmerSwinging(false);
                            }
                        }}
                        aria-label={farmProfileLang('ui.farmerSwingAria')}
                    >
                        <img src={farmerUrl} alt="" loading="lazy" />
                        <span className="farm-island__dust farm-island__dust--a" />
                        <span className="farm-island__dust farm-island__dust--b" />
                        <span className="farm-island__dust farm-island__dust--c" />
                    </button>
                </div>
            </div>
        </div>
    );
};

const FarmFacilityShelf: React.FC<{
    facilities: FarmFacilityView[];
    sourceAvailable: boolean;
    unavailableReason?: string;
}> = ({ facilities, sourceAvailable, unavailableReason }) =>
    sourceAvailable ? (
        <div className="farm-facilities">
            {facilities.map(facility => (
                <div
                    key={facility.id}
                    className={`farm-facility${facility.owned ? ' farm-facility--owned' : ' farm-facility--missing'}`}
                >
                    <div className="farm-facility__image">
                        {facility.iconUrl && <img src={facility.iconUrl} alt="" loading="lazy" />}
                    </div>
                    <strong>{playerRecordLang(facility.name)}</strong>
                    <span>
                        {facility.owned
                            ? farmProfileLang('ui.facilityOwned')
                            : farmProfileLang('ui.facilityMissing')}
                        {facility.level ? ` · Lv.${facility.level}` : ''}
                        {facility.count > 0 ? ` · x${formatFarmCount(facility.count)}` : ''}
                    </span>
                </div>
            ))}
        </div>
    ) : (
        <EmptyDataState
            message={unavailableReason || farmProfileLang('ui.facilitiesUnavailable')}
        />
    );

const FarmCollectionShelf: React.FC<{
    collections: FarmCollectionView[];
    sourceAvailable: boolean;
    unavailableReason?: string;
}> = ({ collections, sourceAvailable, unavailableReason }) =>
    sourceAvailable ? (
        <div className="farm-facilities">
            {collections.map(collection => (
                <div
                    key={collection.id}
                    className={`farm-facility${collection.owned ? ' farm-facility--owned' : ' farm-facility--missing'}`}
                >
                    <div className="farm-facility__image">
                        <img src={collection.iconUrl} alt="" loading="lazy" />
                    </div>
                    <strong>{playerRecordLang(collection.name)}</strong>
                    <span>
                        {collection.owned
                            ? farmProfileLang('ui.collectionFirstObtainedAt', {
                                  time: formatDateTime(collection.firstObtainedAt),
                              })
                            : farmProfileLang('ui.collectionMissing')}
                    </span>
                </div>
            ))}
        </div>
    ) : (
        <EmptyDataState
            message={unavailableReason || farmProfileLang('ui.collectionUnavailable')}
        />
    );

const FarmPlotMap: React.FC<{
    slots: FarmSlot[];
    totalSlots: number;
    onSlotClick: (slot: FarmSlot) => void;
}> = ({ slots, totalSlots, onSlotClick }) => {
    const mapSlots =
        slots.length > 0
            ? slots
            : Array.from(
                  { length: totalSlots },
                  (_, index) =>
                      ({
                          slotIndex: index + 1,
                          cropId: null,
                          state: 'locked',
                          isMature: false,
                          isOverripe: false,
                          plantTime: null,
                          matureTime: null,
                          overripeTime: null,
                          matureRemainingSeconds: null,
                          overripeRemainingSeconds: null,
                          stolenRatio: 0,
                          trellisCrop: false,
                      }) as FarmSlot
              );
    const mapCols = mapSlots.length > 180 ? 10 : mapSlots.length > 96 ? 9 : 8;
    const mapStyle = {
        '--farm-map-cols': mapCols,
    } as React.CSSProperties;

    return (
        <div className="farm-map-wrap">
            <div className="farm-map" style={mapStyle}>
                {mapSlots.map(slot => {
                    const state = normalizeSlotState(slot);
                    const stolen = (slot.stolenRatio || 0) > 0;
                    const cropUrl = cropGrowthTextureUrl(slot, state);
                    const tip = (
                        <div className="farm-tile-tip">
                            <div>{farmProfileLang('ui.tipSlot', { index: slot.slotIndex })}</div>
                            <div>
                                {farmProfileLang('ui.tipCrop', { crop: cropName(slot.cropId) })}
                            </div>
                            <div>
                                {farmProfileLang('ui.tipStatus', { status: stateLabel(state) })}
                            </div>
                            <div>
                                {farmProfileLang('ui.tipStolen', {
                                    ratio: Math.round((slot.stolenRatio || 0) * 100),
                                })}
                            </div>
                            <div>
                                {farmProfileLang('ui.tipPlant', {
                                    time: formatDateTime(slot.plantTime),
                                })}
                            </div>
                        </div>
                    );
                    return (
                        <Tooltip key={slot.slotIndex} title={tip} placement="top">
                            <button
                                type="button"
                                className={`farm-plot farm-plot--${state}${cropUrl ? ' farm-plot--textured' : ''}${stolen ? ' farm-plot--stolen' : ''}`}
                                style={
                                    state !== 'locked' && soilTextureUrl
                                        ? ({
                                              '--farm-soil-texture': `url(${soilTextureUrl})`,
                                          } as React.CSSProperties)
                                        : undefined
                                }
                                onClick={() => onSlotClick(slot)}
                            >
                                {cropUrl && <img src={cropUrl} alt="" loading="lazy" />}
                                {state === 'overmature' && (
                                    <span className="farm-plot__alert">!</span>
                                )}
                                {state === 'locked' && <LockOutlined />}
                            </button>
                        </Tooltip>
                    );
                })}
            </div>
            <div className="farm-map-legend">
                <span>
                    <i className="farm-legend farm-legend--mature" />
                    {farmProfileLang('ui.legendMature')}
                </span>
                <span>
                    <i className="farm-legend farm-legend--growing" />
                    {farmProfileLang('ui.legendGrowing')}
                </span>
                <span>
                    <i className="farm-legend farm-legend--overmature" />
                    {farmProfileLang('ui.legendOverripe')}
                </span>
                <span>
                    <i className="farm-legend farm-legend--empty" />
                    {farmProfileLang('ui.legendEmpty')}
                </span>
                <span>
                    <i className="farm-legend farm-legend--stolen" />
                    {farmProfileLang('ui.legendStolen')}
                </span>
            </div>
        </div>
    );
};

export default FarmSummaryPanel;
