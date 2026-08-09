import React, { useEffect, useMemo, useState } from 'react';
import { Button, Checkbox, Modal, Segmented, Tooltip } from 'antd';
import { CopyOutlined, DownloadOutlined, ShareAltOutlined, SwapOutlined } from '@ant-design/icons';
import { BACKEND_DOMAIN } from '@common/global';
import type { BindPlayerDetailBasic } from '@ecuc/shared/types/player.types';
import type {
    FarmInventoryItem,
    FarmProcessingTask,
    FarmSlot,
    FarmSummary,
} from '../../../../types/gameData';
import { formatNumber } from '../../../../utils/formatNumber';
import { playerRecordLang } from '../../../../utils/playerRecordLang';
import './FarmVisitorPage.css';

interface FarmVisitorPageProps {
    farmData: FarmSummary | null;
    loading?: boolean;
    player?: BindPlayerDetailBasic | null;
}

type FarmTab = 'overview' | 'plots' | 'warehouse' | 'facilities' | 'collection' | 'theft';
type TheftFilter = 'all' | 'outgoing' | 'incoming';
type PlotFilter = 'all' | 'mature' | 'growing' | 'empty' | 'abnormal';
type InventoryFilter = 'all' | 'product' | 'seed' | 'material' | 'tool';

type FarmRegion = {
    id: string;
    stage: number;
    slots: FarmSlot[];
    firstSlot: number;
    lastSlot: number;
    capacity: number;
};
type Facility = {
    id: string;
    name: string;
    icon: string;
    itemIds: string[];
    owned: boolean;
    count: number;
    level: number;
    installed: boolean;
};

type Collection = {
    id: string;
    owned: boolean;
    firstObtainedAt: string | null;
};

type DisplayCabinetItem = {
    id: string;
    name: string;
    slotNumber: number | null;
    label: string | null;
    texture: string | null;
};

const farmText = (key: string, params?: Record<string, string | number>) =>
    playerRecordLang(`farmProfile.v2.${key}`, params);

const textureUrl = (path: string) => `${import.meta.env.BASE_URL}ecfarm/${path}`;

const farmAvatarUrl = (ecid: string, size = 80) =>
    `${BACKEND_DOMAIN}/ec/gamedata/avatar?ecid=${encodeURIComponent(ecid)}&frame=true&size=${size}`;

const PRODUCT_TEXTURES: Record<string, string> = {
    harvest_wreath: 'harvest_wreath.png',
    potato_chips: 'potato_chips.png',
    wheat_beer: 'wheat_beer.png',
    pastoral_painting: 'pastoral_painting.png',
    sweet_potato_pie: 'sweet_potato_pie.png',
    carrot_juice: 'carrot_juice.png',
    carrot_cake: 'carrot_cake.png',
    strawberry_liqueur: 'strawberry_liqueur.png',
    strawberry_smoothie: 'strawberry_smoothie.png',
    strawberry_pie: 'strawberry_pie.png',
    pineapple_pizza: 'pineapple_pizza.png',
    pineapple_rum: 'pineapple_rum.png',
    pineapple_juice: 'pineapple_juice.png',
    blueberry_muffin: 'blueberry_muffin.png',
    blueberry_wine: 'blueberry_wine.png',
    cranberry_wine: 'cranberry_wine.png',
    raspberry_wine: 'raspberry_wine.png',
    sauerkraut: 'sauerkraut.png',
    bread: 'bread.png',
    blackberry_wine: 'blackberry_wine.png',
};

const FACILITY_ITEM_TEXTURE_IDS = new Set([
    'coal',
    'coal_daily',
    'fertilizer',
    'flour',
    'straw',
    'sugar',
    'wood',
]);

const CROP_LABELS: Record<string, string> = {
    wheat: 'WHEAT',
    carrot: 'CARROT',
    potato: 'POTATO',
    beetroot: 'BEETROOT',
    lettuce: 'LETTUCE',
    turnip: 'TURNIP',
    radish: 'RADISH',
    nether_wart: 'NETHER_WART',
    sweet_potato: 'SWEET_POTATO',
    bamboo_shoot: 'BAMBOO_SHOOT',
    broccoli: 'BROCCOLI',
    cabbage: 'CABBAGE',
    cauliflower: 'CAULIFLOWER',
    parsnip: 'PARSNIP',
    blueberry: 'BLUEBERRY',
    rutabaga: 'RUTABAGA',
    raspberry: 'RASPBERRY',
    blackberry: 'BLACKBERRY',
    cranberry: 'CRANBERRY',
    elderberry: 'ELDERBERRY',
    rhubarb: 'RHUBARB',
    coffee: 'COFFEE',
    cucumber: 'CUCUMBER',
    eggplant: 'EGGPLANT',
    grapes: 'GRAPES',
    kiwis: 'KIWIS',
    peas: 'PEAS',
    pineapple: 'PINEAPPLE',
    strawberry: 'STRAWBERRY',
    tea: 'TEA',
    tomato: 'TOMATO',
    spinach: 'SPINACH',
};

const FACILITY_CATALOG: Omit<Facility, 'owned' | 'count' | 'level' | 'installed'>[] = [
    {
        id: 'oven',
        name: 'farm.itemNames.placeableOven',
        icon: 'placeable_oven.png',
        itemIds: ['oven', 'placeable_oven'],
    },
    {
        id: 'grinder',
        name: 'farm.itemNames.placeableGrinder',
        icon: 'placeable_grinder.png',
        itemIds: ['grinder', 'placeable_grinder'],
    },
    {
        id: 'brewery',
        name: 'farm.itemNames.placeableBrewery',
        icon: 'placeable_brewery.png',
        itemIds: ['brewery', 'placeable_brewery'],
    },
    {
        id: 'alchemy',
        name: 'farm.itemNames.placeableAlchemy',
        icon: 'placeable_alchemy.png',
        itemIds: ['alchemy', 'placeable_alchemy'],
    },
    {
        id: 'stirring',
        name: 'farm.itemNames.placeableStirring',
        icon: 'placeable_stirring.png',
        itemIds: ['stirring', 'placeable_stirring'],
    },
    {
        id: 'workbench',
        name: 'farm.itemNames.placeableWorkbench',
        icon: 'placeable_workbench.png',
        itemIds: ['workbench', 'placeable_workbench'],
    },
    {
        id: 'straw_burn_pit',
        name: 'farm.itemNames.placeableStrawBurnPit',
        icon: 'placeable_straw_burn_pit.png',
        itemIds: ['straw_burn_pit', 'placeable_straw_burn_pit'],
    },
];

const COLLECTION_IDS = [
    'strawberry_pie',
    'harvest_wreath',
    'strawberry_liqueur',
    'pineapple_pizza',
    'pineapple_rum',
    'pastoral_painting',
];

// EC 农场实际地皮规则：每一次升级解锁一整片农田，而不是前端随意分组。
const PLOT_STAGE_RULES = [
    { stage: 0, slots: 25, level: 0, cost: 0 },
    { stage: 1, slots: 50, level: 3, cost: 1800 },
    { stage: 2, slots: 82, level: 8, cost: 6800 },
    { stage: 3, slots: 122, level: 14, cost: 18000 },
    { stage: 4, slots: 170, level: 20, cost: 42000 },
    { stage: 5, slots: 226, level: 25, cost: 85000 },
    { stage: 6, slots: 290, level: 30, cost: 160000 },
    { stage: 7, slots: 326, level: 40, cost: 150000 },
    { stage: 8, slots: 362, level: 43, cost: 130000 },
    { stage: 9, slots: 442, level: 50, cost: 600000 },
] as const;

const normalizeId = (value: string | null | undefined) => {
    const normalized = (value || '')
        .trim()
        .replace(/([a-z0-9])([A-Z])/g, '$1_$2')
        .toLowerCase()
        .replace(/^ec_?farm_/, '')
        .replace(/[^a-z0-9]+/g, '_')
        .replace(/^_+|_+$/g, '')
        .replace(/^(?:farm_|product_|s1_house_|house_|s1_)+/, '');
    return ['daily_coal', 'coaldaily', 'coal_daily'].includes(normalized) ||
        (normalized.includes('daily') && normalized.includes('coal'))
        ? 'coal_daily'
        : normalized;
};

const slotState = (slot: FarmSlot) => {
    if (slot.state === 'locked') return 'locked';
    if (slot.isOverripe || slot.state === 'overmature') return 'overmature';
    if (slot.isMature || slot.state === 'mature') return 'mature';
    return slot.cropId ? 'growing' : 'empty';
};

const cropName = (value: string | null | undefined) => {
    const id = normalizeId(value).replace(/^(?:crop_|bush_)/, '');
    return CROP_LABELS[id]
        ? playerRecordLang(`farm.crops.${CROP_LABELS[id]}`)
        : id.replace(/_/g, ' ') || farmText('emptyPlot');
};

const itemDisplayName = (value: string | null | undefined) => {
    const id = normalizeId(value);
    if (!id) return farmText('unknownItem');
    if (PRODUCT_TEXTURES[id])
        return playerRecordLang(
            `farm.itemNames.${id.replace(/_([a-z])/g, (_, c) => c.toUpperCase())}`
        );
    if (id.endsWith('_seed'))
        return farmText('seedName', { crop: cropName(id.replace(/_seed$/, '')) });
    const known: Record<string, string> = {
        coal: 'coal',
        coal_daily: 'coalDaily',
        fertilizer: 'fertilizer',
        flour: 'flour',
        straw: 'straw',
        sugar: 'sugar',
        wood: 'wood',
        watering_can: 'wateringCan',
    };
    if (known[id]) return playerRecordLang(`farm.itemNames.${known[id]}`);

    // ECAPI may return raw crops without filling cropId. The texture resolver already
    // recognizes these IDs, so resolve their localized name from the same crop catalog.
    const cropId = id.replace(/^(?:crop_|bush_)/, '');
    return CROP_LABELS[cropId] ? cropName(cropId) : farmText('unknownItem');
};

const itemName = (item: FarmInventoryItem) => {
    const id = normalizeId(item.itemId);
    if (PRODUCT_TEXTURES[id])
        return playerRecordLang(
            `farm.itemNames.${id.replace(/_([a-z])/g, (_, c) => c.toUpperCase())}`
        );
    if (item.cropId) return cropName(item.cropId);
    return itemDisplayName(item.itemId);
};

const facilityDefinition = (facilityType: string) => {
    const normalized = normalizeId(facilityType).replace(/^placeable_/, '');
    return FACILITY_CATALOG.find(item => item.id === normalized);
};

const facilityDisplayName = (facilityType: string) => {
    const normalized = normalizeId(facilityType).replace(/^placeable_/, '');
    const facility = facilityDefinition(facilityType);
    return facility ? playerRecordLang(facility.name) : normalized.replace(/_/g, ' ');
};

const processingOutputTexture = (outputItemId: string) => {
    const id = normalizeId(outputItemId);
    if (PRODUCT_TEXTURES[id]) return textureUrl(`products/item_icons/${PRODUCT_TEXTURES[id]}`);
    if (FACILITY_ITEM_TEXTURE_IDS.has(id)) return textureUrl(`facilities/item_icons/${id}.png`);
    const cropId = id.replace(/^(?:crop_|bush_)/, '');
    if (CROP_LABELS[cropId]) {
        const prefix = ['blackberry', 'blueberry', 'cranberry', 'elderberry', 'raspberry'].includes(
            cropId
        )
            ? 'bush'
            : 'crop';
        return textureUrl(`crops/item_textures/${prefix}_${cropId}.png`);
    }
    return null;
};

const processingTaskStatus = (task: FarmProcessingTask, currentTime: number) => {
    if (task.collectedAt) return 'collected';
    const expectedCompleteAt = task.expectedCompleteAt ? Date.parse(task.expectedCompleteAt) : NaN;
    if (!Number.isNaN(expectedCompleteAt) && expectedCompleteAt <= currentTime) return 'ready';

    const status = normalizeId(task.status);
    if (status.includes('cancel') || status.includes('fail')) return 'interrupted';
    return 'processing';
};

const formatRemainingTime = (expectedCompleteAt: string | null, currentTime: number) => {
    const completeAt = expectedCompleteAt ? Date.parse(expectedCompleteAt) : NaN;
    if (Number.isNaN(completeAt) || completeAt <= currentTime) return null;

    const remainingSeconds = Math.ceil((completeAt - currentTime) / 1000);
    const hours = Math.floor(remainingSeconds / 3600);
    const minutes = Math.floor((remainingSeconds % 3600) / 60);
    const seconds = remainingSeconds % 60;
    return [hours, minutes, seconds].map(value => String(value).padStart(2, '0')).join(':');
};

const formatFarmDateTime = (value: string | null) => {
    if (!value || Number.isNaN(Date.parse(value))) return farmText('theftTimeUnknown');
    return new Date(value).toLocaleString('zh-CN', {
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
    });
};

const cropTexture = (slot: FarmSlot) => {
    const id = normalizeId(slot.cropId).replace(/^(?:crop_|bush_)/, '');
    if (!id) return '';
    const bush = ['blackberry', 'blueberry', 'cranberry', 'elderberry', 'raspberry'].includes(id);
    const prefix = bush ? 'bush' : 'crop';
    const state = slotState(slot);
    // Block-growth textures include the Minecraft soil block and plant assembly. They look
    // fragmented when each plot is rendered as an independent profile card, so use the
    // matching flat item icon here. While a crop is growing, use its seed icon instead so
    // the profile does not imply that the plot can already be harvested. Only blueberry has
    // a corresponding bush seed icon in the supplied assets; the other bushes fall back to
    // their flat crop icon and retain the explicit growing-state treatment.
    const useSeedIcon = state === 'growing' && (!bush || id === 'blueberry');
    return textureUrl(`crops/item_textures/${prefix}_${id}${useSeedIcon ? '_seeds' : ''}.png`);
};

const itemTexture = (item: FarmInventoryItem) => {
    const id = normalizeId(item.itemId);
    if (PRODUCT_TEXTURES[id]) return textureUrl(`products/item_icons/${PRODUCT_TEXTURES[id]}`);
    if (
        [
            'coal',
            'coal_daily',
            'fertilizer',
            'flour',
            'straw',
            'sugar',
            'wood',
            'watering_can',
        ].includes(id)
    ) {
        return textureUrl(`facilities/item_icons/${id === 'coal_daily' ? 'coal' : id}.png`);
    }
    const crop = normalizeId(item.cropId || item.itemId).replace(/^(?:crop_|bush_)/, '');
    if (!crop) return '';
    const bush = ['blackberry', 'blueberry', 'cranberry', 'elderberry', 'raspberry'].includes(crop);
    return textureUrl(`crops/item_textures/${bush ? `bush_${crop}` : `crop_${crop}`}.png`);
};

const inventoryItems = (farm: FarmSummary) => {
    const grouped = new Map<string, FarmInventoryItem>();
    [...farm.inventory.products, ...farm.inventory.seeds, ...farm.inventory.others]
        .filter(item => Number(item.count) > 0)
        .forEach(item => {
            const key = `${normalizeId(item.itemId)}:${normalizeId(item.cropId || '')}`;
            const previous = grouped.get(key);
            grouped.set(
                key,
                previous ? { ...previous, count: previous.count + Number(item.count) } : item
            );
        });
    return [...grouped.values()];
};

const deriveRegions = (
    slots: FarmSlot[],
    currentStage: number,
    totalSlots: number
): FarmRegion[] => {
    const ordered = [...slots]
        .filter(slot => slotState(slot) !== 'locked')
        .sort((a, b) => a.slotIndex - b.slotIndex);
    const currentRule = PLOT_STAGE_RULES.find(rule => rule.stage === currentStage);
    if (currentRule) {
        return PLOT_STAGE_RULES.filter(rule => rule.stage <= currentStage).map((rule, index) => {
            const previousSlots = index ? PLOT_STAGE_RULES[index - 1].slots : 0;
            const capacity = Math.max(0, Math.min(rule.slots, totalSlots) - previousSlots);
            const slotsInRegion = ordered.filter(
                slot => slot.slotIndex >= previousSlots && slot.slotIndex < rule.slots
            );
            return {
                id: `stage-${rule.stage}`,
                stage: rule.stage,
                slots: slotsInRegion,
                firstSlot: previousSlots,
                lastSlot: Math.max(previousSlots, Math.min(rule.slots, totalSlots) - 1),
                capacity,
            };
        });
    }
    if (!ordered.length) return [];
    const groups: FarmSlot[][] = [[ordered[0]]];
    ordered.slice(1).forEach(slot => {
        const group = groups[groups.length - 1];
        if (slot.slotIndex - group[group.length - 1].slotIndex > 1) groups.push([slot]);
        else group.push(slot);
    });
    return groups.map((slotsInRegion, index) => ({
        id: `region-${index + 1}`,
        stage: index,
        slots: slotsInRegion,
        firstSlot: slotsInRegion[0].slotIndex,
        lastSlot: slotsInRegion[slotsInRegion.length - 1].slotIndex,
        capacity: slotsInRegion.length,
    }));
};

const actionLabel = (action?: string | null, itemId?: string | null) => {
    const source = normalizeId(action || '');
    const labels: Record<string, string> = {
        buy_seed: farmText('activity.buySeed'),
        plant: farmText('activity.planted'),
        harvest: farmText('activity.harvested'),
        water: farmText('activity.watered'),
        fertilize: farmText('activity.fertilized'),
        upgrade_plot: farmText('activity.upgradedPlot'),
        unlock_plot: farmText('activity.unlockedPlot'),
    };
    if (source === 'buy_seed' && itemId)
        return farmText('activity.boughtItem', { item: itemDisplayName(itemId) });
    if (labels[source]) return labels[source];
    if (itemId && normalizeId(itemId).includes('seed'))
        return farmText('activity.addedItem', { item: itemDisplayName(itemId) });
    return farmText('noRecentAction');
};

const slotStateLabel = (slot: FarmSlot) => {
    const labels: Record<string, string> = {
        mature: farmText('slotStates.mature'),
        growing: farmText('slotStates.growing'),
        empty: farmText('slotStates.empty'),
        overmature: farmText('slotStates.overmature'),
        locked: farmText('slotStates.locked'),
    };
    return labels[slotState(slot)] || farmText('slotStates.growing');
};

const formatRemaining = (seconds: number | null) => {
    if (seconds === null || seconds === undefined || seconds < 0) return '';
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.ceil((seconds % 3600) / 60);
    if (hours) return farmText('slotTime.hoursMinutes', { hours, minutes });
    return farmText('slotTime.minutes', { minutes: Math.max(1, minutes) });
};

const slotTimeHint = (slot: FarmSlot) => {
    if (slotState(slot) === 'mature' && slot.overripeRemainingSeconds !== null)
        return farmText('slotTime.untilOverripe', {
            time: formatRemaining(slot.overripeRemainingSeconds),
        });
    if (slotState(slot) === 'growing' && slot.matureRemainingSeconds !== null)
        return farmText('slotTime.untilMature', {
            time: formatRemaining(slot.matureRemainingSeconds),
        });
    if (slotState(slot) === 'overmature') return farmText('slotTime.harvestSoon');
    if (slot.plantTime)
        return farmText('slotTime.plantedAt', {
            time: new Date(slot.plantTime).toLocaleString('zh-CN'),
        });
    return slotState(slot) === 'empty' ? farmText('slotTime.readyToPlant') : '';
};

const inventoryKind = (item: FarmInventoryItem): InventoryFilter => {
    const id = normalizeId(item.itemId);
    if (item.category === 'product' || Boolean(PRODUCT_TEXTURES[id])) return 'product';
    if (item.category === 'seed' || id.endsWith('_seed')) return 'seed';
    if (['coal', 'coal_daily', 'flour', 'straw', 'sugar', 'wood'].includes(id)) return 'material';
    if (item.category === 'consumable' || ['fertilizer', 'watering_can'].includes(id))
        return 'tool';
    return 'material';
};

const loadCanvasImage = (src: string) =>
    new Promise<HTMLImageElement>((resolve, reject) => {
        const image = new Image();
        image.onload = () => resolve(image);
        image.onerror = reject;
        image.src = src;
    });

const downloadCanvasImage = (dataUrl: string, filename: string) => {
    const link = document.createElement('a');
    link.href = dataUrl;
    link.download = filename;
    link.click();
};

const drawShareCard = async ({
    template,
    playerName,
    level,
    stageName,
    activeSlots,
    fc,
    representativeCrop,
    items,
    slots,
    hidePrivate,
}: {
    template: string;
    playerName: string;
    level: number;
    stageName: string;
    activeSlots: number;
    fc: number;
    representativeCrop: string;
    items: FarmInventoryItem[];
    slots: FarmSlot[];
    hidePrivate: boolean;
}) => {
    const canvas = document.createElement('canvas');
    canvas.width = 1080;
    canvas.height = 1350;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas unavailable');

    ctx.fillStyle = '#f4ead2';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    try {
        const scene = await loadCanvasImage(textureUrl('scenes/farm-estate-evening.png'));
        ctx.drawImage(scene, 0, 0, canvas.width, 580);
    } catch {
        ctx.fillStyle = '#6e8d5e';
        ctx.fillRect(0, 0, canvas.width, 580);
    }
    ctx.fillStyle = 'rgba(35, 29, 21, 0.5)';
    ctx.fillRect(0, 0, canvas.width, 580);
    ctx.fillStyle = '#fff8e9';
    ctx.font = '600 62px "LXGW WenKai", "STKaiti", serif';
    ctx.fillText(farmText('shareCard.farmName', { name: playerName }), 72, 108);
    ctx.font = '500 30px "HarmonyOS Sans SC", "Microsoft YaHei", sans-serif';
    ctx.fillText(
        farmText('shareCard.profile', { level, stage: stageName, count: activeSlots }),
        75,
        158
    );

    const title =
        template === 'warehouse'
            ? farmText('shareCard.warehouseTitle')
            : template === 'plots'
              ? farmText('shareCard.plotsTitle')
              : template === 'collection'
                ? farmText('shareCard.collectionTitle')
                : farmText('shareCard.postcardTitle');
    ctx.fillStyle = '#3c2e21';
    ctx.font = '600 45px "LXGW WenKai", "STKaiti", serif';
    ctx.fillText(title, 76, 670);
    ctx.fillStyle = '#6b5a42';
    ctx.font = '400 27px "HarmonyOS Sans SC", "Microsoft YaHei", sans-serif';

    const lines =
        template === 'warehouse'
            ? items
                  .filter(item => Number(item.count) >= 1)
                  .sort((a, b) => Number(b.count) - Number(a.count))
                  .slice(0, 6)
                  .map(item => `${itemName(item)}  ×${formatNumber(item.count)}`)
            : template === 'plots'
              ? [
                    farmText('shareCard.matureCount', {
                        count: slots.filter(slot => slotState(slot) === 'mature').length,
                    }),
                    farmText('shareCard.growingCount', {
                        count: slots.filter(slot => slotState(slot) === 'growing').length,
                    }),
                    farmText('shareCard.emptyCount', {
                        count: slots.filter(slot => slotState(slot) === 'empty').length,
                    }),
                    farmText('shareCard.attentionCount', {
                        count: slots.filter(slot => slotState(slot) === 'overmature').length,
                    }),
                ]
              : [
                    representativeCrop
                        ? farmText('shareCard.signatureCrop', {
                              crop: cropName(representativeCrop),
                          })
                        : farmText('shareCard.cropsGrowing'),
                    farmText('shareCard.stage', { stage: stageName }),
                    farmText('shareCard.cultivated', { count: activeSlots }),
                    ...(hidePrivate
                        ? []
                        : [
                              farmText('shareCard.fcBalance', {
                                  amount: formatNumber(fc),
                              }),
                          ]),
                ];
    lines.forEach((line, index) => {
        ctx.fillStyle = index % 2 ? '#e6d8bb' : '#f9f1df';
        ctx.fillRect(76, 718 + index * 82, 928, 62);
        ctx.fillStyle = '#554330';
        ctx.fillText(line, 104, 760 + index * 82);
    });
    ctx.fillStyle = '#8b7556';
    ctx.font = '400 22px "HarmonyOS Sans SC", "Microsoft YaHei", sans-serif';
    ctx.fillText(farmText('shareCard.footer'), 76, 1274);
    return canvas.toDataURL('image/png');
};

const FarmVisitorPage: React.FC<FarmVisitorPageProps> = ({ farmData, loading, player }) => {
    const [tab, setTab] = useState<FarmTab>('overview');
    const [plotFilter, setPlotFilter] = useState<PlotFilter>('all');
    const [cropFilter, setCropFilter] = useState<string>('all');
    const [regionId, setRegionId] = useState<string>('');
    const [selectedSlot, setSelectedSlot] = useState<FarmSlot | null>(null);
    const [inventoryFilter, setInventoryFilter] = useState<InventoryFilter>('all');
    const [warehouseMode, setWarehouseMode] = useState<'shelf' | 'bag'>('shelf');
    const [theftFilter, setTheftFilter] = useState<TheftFilter>('all');
    const [shareOpen, setShareOpen] = useState(false);
    const [shareTemplate, setShareTemplate] = useState('postcard');
    const [hidePrivate, setHidePrivate] = useState(false);
    const [shareImage, setShareImage] = useState<string | null>(null);
    const [shareLoading, setShareLoading] = useState(false);
    const [currentTime, setCurrentTime] = useState(() => Date.now());

    useEffect(() => {
        if (tab !== 'facilities') return;
        setCurrentTime(Date.now());
        const timer = window.setInterval(() => setCurrentTime(Date.now()), 1000);
        return () => window.clearInterval(timer);
    }, [tab]);

    const slots = useMemo(() => farmData?.slots ?? [], [farmData?.slots]);
    const allItems = useMemo(() => (farmData ? inventoryItems(farmData) : []), [farmData]);
    const totalSlots =
        farmData?.slotTotals?.total ||
        farmData?.player?.plotSlotCount ||
        slots.filter(slot => slotState(slot) !== 'locked').length;
    const currentStage = farmData?.player?.plotStage ?? -1;
    const regions = useMemo(
        () => deriveRegions(slots, currentStage, totalSlots),
        [currentStage, slots, totalSlots]
    );
    const selectedRegion = regions.find(region => region.id === regionId) || regions[0];
    const cropOptions = useMemo(
        () => [...new Set(slots.map(slot => normalizeId(slot.cropId)).filter(Boolean))],
        [slots]
    );
    const representativeCrop = useMemo(() => {
        const counts = new Map<string, number>();
        slots.forEach(slot => {
            const id = normalizeId(slot.cropId);
            if (id) counts.set(id, (counts.get(id) || 0) + 1);
        });
        return [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] || '';
    }, [slots]);
    const facilities = useMemo<Facility[]>(
        () =>
            FACILITY_CATALOG.map(facility => {
                const matched = farmData?.facilities.find(item =>
                    facility.itemIds.some(id =>
                        [item.facilityId, item.itemId, item.id]
                            .map(normalizeId)
                            .includes(normalizeId(id))
                    )
                );
                return {
                    ...facility,
                    count: Number(matched?.count || 0),
                    owned: Boolean(matched?.owned),
                    level: Number(matched?.level || 0),
                    installed: Boolean(matched?.installed),
                };
            }),
        [farmData?.facilities]
    );
    const collections = useMemo<Collection[]>(() => {
        const archiveItems = farmData?.archive?.data ?? [];
        return COLLECTION_IDS.map(id => {
            const item = archiveItems.find(
                archiveItem => normalizeId(archiveItem.archiveItemId) === id
            );
            return {
                id,
                owned: Boolean(item),
                firstObtainedAt: item?.firstObtainedAt ?? null,
            };
        });
    }, [farmData?.archive?.data]);
    const displayedCabinetItems = useMemo<DisplayCabinetItem[]>(() => {
        const archiveItems = farmData?.archive?.data ?? [];
        return archiveItems
            .filter(item => item.display.enabled)
            .map(item => {
                const id = normalizeId(item.archiveItemId);
                return {
                    id,
                    name: item.itemName || itemDisplayName(item.archiveItemId),
                    slotNumber: item.display.slotNumber,
                    label: item.display.label,
                    texture: processingOutputTexture(item.archiveItemId),
                };
            })
            .sort(
                (left, right) =>
                    (left.slotNumber ?? Number.MAX_SAFE_INTEGER) -
                    (right.slotNumber ?? Number.MAX_SAFE_INTEGER)
            );
    }, [farmData?.archive?.data]);
    const theftRecords = useMemo(
        () =>
            [...(farmData?.theftRecords ?? [])].sort(
                (left, right) =>
                    Date.parse(right.timestamp || '') - Date.parse(left.timestamp || '')
            ),
        [farmData?.theftRecords]
    );

    if (loading) return <div className="farm-visitor farm-visitor--loading" />;
    if (!farmData?.player)
        return <div className="farm-visitor farm-visitor--empty">{farmText('noFarm')}</div>;

    const playerName = player?.name || farmData.ecid;
    const farmNameSuffix = farmText('farmLabel');
    const farmDisplayName = `${playerName} ${farmNameSuffix}`;
    const farmNameFontSize = Math.max(
        10,
        Math.min(22, Math.round(210 / Math.max([...farmDisplayName].length, 1)))
    );
    const stageName = farmData.player.plotStageName || `S${farmData.player.plotStage}`;
    const activeSlots = slots.filter(slot => slotState(slot) !== 'locked').length;
    const nextStage = PLOT_STAGE_RULES.find(rule => rule.stage === currentStage + 1);
    const recentAction = farmData.recentFcSpends?.[0];
    const featureCollections = collections.filter(item => item.owned).slice(0, 3);
    const workingFacilities = facilities.filter(item => item.owned).slice(0, 3);
    const visibleRegionSlots = (selectedRegion?.slots || []).filter(slot => {
        const state = slotState(slot);
        const stateMatch =
            plotFilter === 'all' ||
            (plotFilter === 'abnormal' ? state === 'overmature' : state === plotFilter);
        return stateMatch && (cropFilter === 'all' || normalizeId(slot.cropId) === cropFilter);
    });
    const filteredItems = allItems.filter(item => {
        if (Number(item.count) < 1) return false;
        if (inventoryFilter === 'all') return true;
        return inventoryKind(item) === inventoryFilter;
    });
    const isOwnTheftRecord = (ecid: string) =>
        ecid.toLocaleLowerCase() === farmData.ecid.toLocaleLowerCase();
    const outgoingTheftRecords = theftRecords.filter(record => isOwnTheftRecord(record.thiefEcid));
    const incomingTheftRecords = theftRecords.filter(record => isOwnTheftRecord(record.victimEcid));
    const visibleTheftRecords = theftRecords.filter(record => {
        if (theftFilter === 'outgoing') return isOwnTheftRecord(record.thiefEcid);
        if (theftFilter === 'incoming') return isOwnTheftRecord(record.victimEcid);
        return true;
    });

    const shareLine = [
        `${playerName} ${farmText('farmLabel')}`,
        `${farmText('level')} ${farmData.player.level} · ${stageName}`,
        `${farmText('plotsCultivated', { count: activeSlots })}`,
        representativeCrop ? `${farmText('signatureCrop')}: ${cropName(representativeCrop)}` : '',
        hidePrivate ? '' : `FC ${formatNumber(farmData.player.fc || 0)}`,
    ]
        .filter(Boolean)
        .join('\n');

    const copyShare = async () => {
        await navigator.clipboard?.writeText(shareLine);
    };

    const generateShareCard = async () => {
        setShareLoading(true);
        try {
            const image = await drawShareCard({
                template: shareTemplate,
                playerName,
                level: farmData.player?.level || 0,
                stageName,
                activeSlots,
                fc: farmData.player?.fc || 0,
                representativeCrop,
                items: allItems,
                slots,
                hidePrivate,
            });
            setShareImage(image);
        } finally {
            setShareLoading(false);
        }
    };

    return (
        <section className="farm-visitor">
            <nav className="farm-visitor__tabs" aria-label={farmText('tabsLabel')}>
                {(
                    [
                        'overview',
                        'plots',
                        'warehouse',
                        'facilities',
                        'collection',
                        'theft',
                    ] as FarmTab[]
                ).map(key => (
                    <button
                        key={key}
                        type="button"
                        className={tab === key ? 'is-active' : ''}
                        onClick={() => setTab(key)}
                    >
                        <span aria-hidden="true">
                            {key === 'theft' ? (
                                <SwapOutlined />
                            ) : (
                                (
                                    {
                                        overview: '⌂',
                                        plots: '⌑',
                                        warehouse: '□',
                                        facilities: '⚙',
                                        collection: '✦',
                                    } as Record<Exclude<FarmTab, 'theft'>, string>
                                )[key]
                            )}
                        </span>
                        {farmText(`tabs.${key}`)}
                    </button>
                ))}
            </nav>

            {tab === 'overview' && (
                <div className="farm-overview">
                    <header className="farm-scene">
                        <div className="farm-scene__shade" />
                        <div className="farm-scene__dossier">
                            <span className="farm-scene__dossier-kicker">
                                {farmText('welcome')}
                            </span>
                            <img
                                src={`${BACKEND_DOMAIN}/ec/gamedata/avatar?ecid=${encodeURIComponent(player?.ecid || farmData.ecid)}&frame=true&size=128`}
                                alt=""
                            />
                            <h1 style={{ fontSize: `${farmNameFontSize}px` }}>{farmDisplayName}</h1>
                            <strong className="farm-scene__title">
                                {farmText('titlePrefix')} {farmText('personaTitle')}
                            </strong>
                            <p>{farmText('personaBody')}</p>
                            <div className="farm-scene__ledger">
                                <span>Lv.{farmData.player.level}</span>
                                <span>{stageName}</span>
                                <span>{farmText('plotsCultivated', { count: activeSlots })}</span>
                                <span>FC {formatNumber(farmData.player.fc || 0)}</span>
                            </div>
                        </div>
                        <Button
                            className="farm-share-button"
                            icon={<ShareAltOutlined />}
                            onClick={() => setShareOpen(true)}
                        >
                            {farmText('shareFarm')}
                        </Button>
                    </header>
                    <div className="farm-overview__stories">
                        <article className="farm-story farm-story--journal">
                            <span>{farmText('recentHarvest')}</span>
                            <strong>
                                {recentAction
                                    ? actionLabel(recentAction.actionName, recentAction.itemId)
                                    : farmText('noRecentAction')}
                            </strong>
                            <small>
                                {recentAction?.spentAt
                                    ? new Date(recentAction.spentAt).toLocaleDateString('zh-CN', {
                                          month: 'long',
                                          day: 'numeric',
                                      })
                                    : farmText('diaryEmpty')}
                            </small>
                        </article>
                        <article className="farm-story farm-story--crop">
                            <span>{farmText('signatureCrop')}</span>
                            <div>
                                {representativeCrop && (
                                    <img
                                        src={cropTexture(
                                            slots.find(
                                                slot =>
                                                    normalizeId(slot.cropId) === representativeCrop
                                            ) || slots[0]
                                        )}
                                        alt=""
                                    />
                                )}
                                <strong>
                                    {representativeCrop
                                        ? cropName(representativeCrop)
                                        : farmText('noRepresentativeCrop')}
                                </strong>
                            </div>
                        </article>
                        <article className="farm-story farm-story--workshop">
                            <span>{farmText('workingFacilities')}</span>
                            <div className="farm-mini-icons">
                                {!farmData.facilitiesSourceAvailable
                                    ? farmText('facilitiesUnavailable')
                                    : workingFacilities.length
                                      ? workingFacilities.map(facility => (
                                            <Tooltip
                                                key={facility.id}
                                                title={playerRecordLang(facility.name)}
                                            >
                                                <img
                                                    src={textureUrl(
                                                        `facilities/item_icons/${facility.icon}`
                                                    )}
                                                    alt=""
                                                />
                                            </Tooltip>
                                        ))
                                      : farmText('noWorkingFacility')}
                            </div>
                        </article>
                        <article className="farm-story farm-story--cabinet">
                            <span>{farmText('featuredCollection')}</span>
                            <div className="farm-mini-icons">
                                {!farmData.archive.sourceAvailable
                                    ? farmText('archiveUnavailable')
                                    : featureCollections.length
                                      ? featureCollections.map(item => (
                                            <img
                                                key={item.id}
                                                src={textureUrl(
                                                    `products/item_icons/${PRODUCT_TEXTURES[item.id]}`
                                                )}
                                                alt=""
                                            />
                                        ))
                                      : farmText('noCollection')}
                            </div>
                        </article>
                    </div>
                </div>
            )}

            {tab === 'plots' && (
                <div className="farm-subpage farm-plots-page">
                    <header className="farm-subpage__head">
                        <div>
                            <span>{farmText('plotsEyebrow')}</span>
                            <h2>{farmText('plotsTitle')}</h2>
                            <p>{farmText('plotsDescription')}</p>
                        </div>
                        <div className="farm-land-status">
                            <strong>{farmText('plotsCultivated', { count: activeSlots })}</strong>
                            <span>{farmText('currentStage', { stage: stageName })}</span>
                            <small>
                                {nextStage
                                    ? farmText('nextStageInfo', {
                                          count:
                                              nextStage.slots -
                                              (PLOT_STAGE_RULES.find(
                                                  rule => rule.stage === currentStage
                                              )?.slots || 0),
                                          level: nextStage.level,
                                          cost: formatNumber(nextStage.cost),
                                      })
                                    : farmText('allLandCultivated')}
                            </small>
                        </div>
                    </header>
                    <div className="farm-plot-controls">
                        <Segmented
                            value={plotFilter}
                            onChange={value => setPlotFilter(value as PlotFilter)}
                            options={['all', 'mature', 'growing', 'empty', 'abnormal'].map(
                                value => ({ value, label: farmText(`filters.${value}`) })
                            )}
                        />
                        <select
                            value={cropFilter}
                            onChange={event => setCropFilter(event.target.value)}
                        >
                            <option value="all">{farmText('allCrops')}</option>
                            {cropOptions.map(crop => (
                                <option key={crop} value={crop}>
                                    {cropName(crop)}
                                </option>
                            ))}
                        </select>
                    </div>
                    <div className="farm-region-overview">
                        {regions.map((region, index) => (
                            <button
                                key={region.id}
                                type="button"
                                className={selectedRegion?.id === region.id ? 'is-selected' : ''}
                                onClick={() => {
                                    setRegionId(region.id);
                                    setSelectedSlot(null);
                                }}
                            >
                                <span>{farmText('region', { index: index + 1 })}</span>
                                <small>
                                    #{region.firstSlot}–#{region.lastSlot}
                                </small>
                                <PlotStatusMap slots={region.slots} />
                            </button>
                        ))}
                        <div className="farm-region-overview__fog">
                            <strong>{farmText('frontierTitle')}</strong>
                            <span>{farmText('frontierDescription')}</span>
                        </div>
                    </div>
                    {selectedRegion && (
                        <section className="farm-region-detail">
                            <div>
                                <span>{farmText('selectedRegion')}</span>
                                <h3>
                                    {farmText('region', {
                                        index: regions.indexOf(selectedRegion) + 1,
                                    })}{' '}
                                    · {visibleRegionSlots.length} {farmText('plotsUnit')}
                                </h3>
                            </div>
                            <div className="farm-real-plots">
                                {visibleRegionSlots.map(slot => (
                                    <button
                                        type="button"
                                        key={slot.slotIndex}
                                        className={`farm-real-plot farm-real-plot--${slotState(slot)} ${selectedSlot?.slotIndex === slot.slotIndex ? 'is-selected' : ''}`}
                                        aria-label={`${cropName(slot.cropId)}，${slotStateLabel(slot)}`}
                                        onClick={() => setSelectedSlot(slot)}
                                    >
                                        {slot.cropId && (
                                            <img
                                                src={cropTexture(slot)}
                                                alt={cropName(slot.cropId)}
                                            />
                                        )}
                                        <small>{slotStateLabel(slot)}</small>
                                    </button>
                                ))}
                            </div>
                            {selectedSlot && (
                                <aside className="farm-plot-inspector">
                                    <div>
                                        {selectedSlot.cropId && (
                                            <img
                                                src={cropTexture(selectedSlot)}
                                                alt={cropName(selectedSlot.cropId)}
                                            />
                                        )}
                                        <span>{cropName(selectedSlot.cropId)}</span>
                                    </div>
                                    <strong>{slotStateLabel(selectedSlot)}</strong>
                                    <p>{slotTimeHint(selectedSlot)}</p>
                                    {selectedSlot.stolenRatio > 0 && (
                                        <small>
                                            {farmText('slotTime.stolen', {
                                                percent: Math.round(selectedSlot.stolenRatio * 100),
                                            })}
                                        </small>
                                    )}
                                </aside>
                            )}
                        </section>
                    )}
                </div>
            )}

            {tab === 'warehouse' && (
                <div className="farm-subpage">
                    <header className="farm-subpage__head">
                        <div>
                            <span>{farmText('warehouseEyebrow')}</span>
                            <h2>{farmText('warehouseTitle')}</h2>
                            <p>{farmText('warehouseDescription')}</p>
                        </div>
                        <Segmented
                            value={warehouseMode}
                            onChange={value => setWarehouseMode(value as 'shelf' | 'bag')}
                            options={[
                                { value: 'shelf', label: farmText('shelfMode') },
                                { value: 'bag', label: farmText('bagMode') },
                            ]}
                        />
                    </header>
                    <div className="farm-warehouse-controls">
                        <Segmented
                            value={inventoryFilter}
                            onChange={value => setInventoryFilter(value as InventoryFilter)}
                            options={['all', 'product', 'seed', 'material', 'tool'].map(value => ({
                                value,
                                label: farmText(`inventory.${value}`),
                            }))}
                        />
                    </div>
                    <div className={`farm-warehouse farm-warehouse--${warehouseMode}`}>
                        {filteredItems.map(item => (
                            <article key={`${item.itemId}-${item.cropId || ''}`}>
                                <div>
                                    {itemTexture(item) && <img src={itemTexture(item)} alt="" />}
                                </div>
                                <strong>{itemName(item)}</strong>
                                <span>x{formatNumber(item.count)}</span>
                            </article>
                        ))}
                    </div>
                </div>
            )}

            {tab === 'facilities' && (
                <div className="farm-subpage">
                    <header className="farm-subpage__head">
                        <div>
                            <span>{farmText('workshopEyebrow')}</span>
                            <h2>{farmText('workshopTitle')}</h2>
                            <p>{farmText('workshopDescription')}</p>
                        </div>
                    </header>
                    {farmData.facilitiesSourceAvailable ||
                    farmData.processingTasksSourceAvailable ? (
                        <>
                            <ProcessingTaskSection
                                tasks={farmData.processingTasks}
                                sourceAvailable={farmData.processingTasksSourceAvailable}
                                unavailableReason={farmData.processingTasksUnavailableReason}
                                currentTime={currentTime}
                            />
                            {farmData.facilitiesSourceAvailable ? (
                                <>
                                    <FacilitySection
                                        title={farmText('ownedFacilities')}
                                        facilities={facilities.filter(facility => facility.owned)}
                                        empty={farmText('noOwnedFacilities')}
                                        owned
                                    />
                                    <FacilitySection
                                        title={farmText('lockedFacilities')}
                                        facilities={facilities.filter(facility => !facility.owned)}
                                        empty={farmText('noLockedFacilities')}
                                    />
                                </>
                            ) : (
                                <p className="farm-data-unavailable">
                                    {farmData.facilitiesUnavailableReason ||
                                        farmText('facilitiesUnavailable')}
                                </p>
                            )}
                        </>
                    ) : (
                        <p className="farm-data-unavailable">
                            {farmData.facilitiesUnavailableReason ||
                                farmText('facilitiesUnavailable')}
                        </p>
                    )}
                </div>
            )}

            {tab === 'theft' && (
                <div className="farm-subpage farm-theft-page">
                    <header className="farm-subpage__head">
                        <div>
                            <span>{farmText('theftEyebrow')}</span>
                            <h2>{farmText('theftTitle')}</h2>
                            <p>{farmText('theftDescription')}</p>
                        </div>
                    </header>

                    {!farmData.theftRecordsSourceAvailable ? (
                        <p className="farm-data-unavailable">
                            {farmData.theftRecordsUnavailableReason || farmText('theftUnavailable')}
                        </p>
                    ) : (
                        <>
                            <section
                                className="farm-theft-summary"
                                aria-label={farmText('theftSummaryLabel')}
                            >
                                <article className="farm-theft-summary__card farm-theft-summary__card--outgoing">
                                    <span>{farmText('theftOutgoingTitle')}</span>
                                    <strong>{outgoingTheftRecords.length}</strong>
                                    <small>
                                        {farmText('theftFcGain', {
                                            amount: formatNumber(
                                                outgoingTheftRecords.reduce(
                                                    (total, record) =>
                                                        total + Number(record.fcGain || 0),
                                                    0
                                                )
                                            ),
                                        })}
                                    </small>
                                </article>
                                <article className="farm-theft-summary__card farm-theft-summary__card--incoming">
                                    <span>{farmText('theftIncomingTitle')}</span>
                                    <strong>{incomingTheftRecords.length}</strong>
                                    <small>
                                        {farmText('theftCropTaken', {
                                            amount: formatNumber(
                                                incomingTheftRecords.reduce(
                                                    (total, record) =>
                                                        total + Number(record.amount || 0),
                                                    0
                                                )
                                            ),
                                        })}
                                    </small>
                                </article>
                            </section>

                            <div className="farm-theft-controls">
                                <Segmented
                                    value={theftFilter}
                                    onChange={value => setTheftFilter(value as TheftFilter)}
                                    options={[
                                        { label: farmText('theftFilters.all'), value: 'all' },
                                        {
                                            label: farmText('theftFilters.outgoing'),
                                            value: 'outgoing',
                                        },
                                        {
                                            label: farmText('theftFilters.incoming'),
                                            value: 'incoming',
                                        },
                                    ]}
                                />
                                <span>
                                    {farmText('theftRecordCount', {
                                        count: visibleTheftRecords.length,
                                    })}
                                </span>
                            </div>

                            {visibleTheftRecords.length ? (
                                <section className="farm-theft-ledger">
                                    {visibleTheftRecords.map(record => {
                                        const outgoing = isOwnTheftRecord(record.thiefEcid);
                                        const counterpart = outgoing ? record.victim : record.thief;
                                        const counterpartName =
                                            counterpart.displayName || counterpart.ecid;
                                        const cropTexture = processingOutputTexture(record.cropId);
                                        const statusKey = outgoing
                                            ? record.captured
                                                ? 'theftOutgoingCaptured'
                                                : 'theftOutgoingSuccess'
                                            : record.captured
                                              ? 'theftIncomingDefended'
                                              : 'theftIncomingLost';
                                        const counterpartStage =
                                            counterpart.plotStageName ||
                                            (counterpart.plotStage === null
                                                ? farmText('theftStageUnknown')
                                                : `S${counterpart.plotStage}`);
                                        return (
                                            <article
                                                key={`${record.id}-${record.timestamp || 'unknown'}`}
                                                className={`farm-theft-record ${outgoing ? 'is-outgoing' : 'is-incoming'}`}
                                            >
                                                <time>{formatFarmDateTime(record.timestamp)}</time>
                                                <div className="farm-theft-record__players">
                                                    <div className="farm-theft-record__player">
                                                        <img
                                                            src={farmAvatarUrl(record.thief.ecid)}
                                                            alt=""
                                                        />
                                                        <strong>
                                                            {outgoing
                                                                ? playerName
                                                                : counterpartName}
                                                        </strong>
                                                        {!outgoing && (
                                                            <small>
                                                                {counterpart.level === null
                                                                    ? farmText('theftLevelUnknown')
                                                                    : farmText('theftPlayerLevel', {
                                                                          level: counterpart.level,
                                                                      })}{' '}
                                                                · {counterpartStage}
                                                            </small>
                                                        )}
                                                    </div>
                                                    <span
                                                        className="farm-theft-record__direction"
                                                        aria-hidden="true"
                                                    >
                                                        →
                                                    </span>
                                                    <div className="farm-theft-record__player">
                                                        <img
                                                            src={farmAvatarUrl(record.victim.ecid)}
                                                            alt=""
                                                        />
                                                        <strong>
                                                            {outgoing
                                                                ? counterpartName
                                                                : playerName}
                                                        </strong>
                                                        {outgoing && (
                                                            <small>
                                                                {counterpart.level === null
                                                                    ? farmText('theftLevelUnknown')
                                                                    : farmText('theftPlayerLevel', {
                                                                          level: counterpart.level,
                                                                      })}{' '}
                                                                · {counterpartStage}
                                                            </small>
                                                        )}
                                                    </div>
                                                </div>
                                                <div className="farm-theft-record__crop">
                                                    {cropTexture && (
                                                        <img src={cropTexture} alt="" />
                                                    )}
                                                    <span>{cropName(record.cropId)}</span>
                                                    <strong>× {formatNumber(record.amount)}</strong>
                                                </div>
                                                <div className="farm-theft-record__result">
                                                    <span
                                                        className={
                                                            record.captured
                                                                ? 'is-captured'
                                                                : 'is-success'
                                                        }
                                                    >
                                                        {farmText(statusKey)}
                                                    </span>
                                                    <small>
                                                        {farmText(
                                                            outgoing
                                                                ? 'theftFcGain'
                                                                : 'theftOpponentFcGain',
                                                            { amount: formatNumber(record.fcGain) }
                                                        )}
                                                    </small>
                                                </div>
                                            </article>
                                        );
                                    })}
                                </section>
                            ) : (
                                <p className="farm-theft-empty">{farmText('theftEmpty')}</p>
                            )}
                        </>
                    )}
                </div>
            )}

            {tab === 'collection' && (
                <div className="farm-subpage">
                    <header className="farm-subpage__head farm-subpage__head--collection">
                        <div>
                            <span>{farmText('collectionEyebrow')}</span>
                            <h2>{farmText('collectionTitle')}</h2>
                            <p>{farmText('collectionDescription')}</p>
                        </div>
                        <strong className="farm-collection-progress">
                            {farmData.archive.sourceAvailable
                                ? `${collections.filter(item => item.owned).length} / ${collections.length}`
                                : `- / ${collections.length}`}
                        </strong>
                    </header>
                    <section className="farm-showcase">
                        <div>
                            <span>{farmText('showcaseTitle')}</span>
                            <h3>
                                {displayedCabinetItems.length
                                    ? farmText('showcaseConfigured', {
                                          count: displayedCabinetItems.length,
                                      })
                                    : farmText('showcaseDescription')}
                            </h3>
                        </div>
                        {displayedCabinetItems.length > 0 && (
                            <div className="farm-showcase__items">
                                {displayedCabinetItems.map(item => (
                                    <article key={`${item.id}-${item.slotNumber ?? 'unplaced'}`}>
                                        {item.texture ? (
                                            <img src={item.texture} alt={item.name} />
                                        ) : (
                                            <span className="farm-showcase__fallback">?</span>
                                        )}
                                        <strong>{item.name}</strong>
                                        <small>
                                            {item.label ||
                                                farmText('showcaseSlot', {
                                                    slot: item.slotNumber ?? '-',
                                                })}
                                        </small>
                                    </article>
                                ))}
                            </div>
                        )}
                    </section>
                    {farmData.archive.sourceAvailable ? (
                        <div className="farm-codex">
                            {collections.map(item => (
                                <article key={item.id} className={item.owned ? 'is-owned' : ''}>
                                    <div>
                                        <img
                                            src={textureUrl(
                                                `products/item_icons/${PRODUCT_TEXTURES[item.id]}`
                                            )}
                                            alt=""
                                        />
                                    </div>
                                    <strong>
                                        {playerRecordLang(
                                            `farm.itemNames.${item.id.replace(/_([a-z])/g, (_, c) => c.toUpperCase())}`
                                        )}
                                    </strong>
                                    <span>
                                        {item.owned
                                            ? farmText('firstCollectedAt', {
                                                  time: item.firstObtainedAt
                                                      ? new Date(
                                                            item.firstObtainedAt
                                                        ).toLocaleString('zh-CN', {
                                                            month: '2-digit',
                                                            day: '2-digit',
                                                            hour: '2-digit',
                                                            minute: '2-digit',
                                                        })
                                                      : farmText('collected'),
                                              })
                                            : farmText('lockedHint')}
                                    </span>
                                </article>
                            ))}
                        </div>
                    ) : (
                        <p className="farm-data-unavailable">
                            {farmData.archive.unavailableReason || farmText('archiveUnavailable')}
                        </p>
                    )}
                </div>
            )}

            <Modal
                open={shareOpen}
                onCancel={() => setShareOpen(false)}
                footer={null}
                title={farmText('shareFarm')}
            >
                <div className="farm-share-modal">
                    <Segmented
                        block
                        value={shareTemplate}
                        onChange={value => setShareTemplate(String(value))}
                        options={[
                            { value: 'postcard', label: farmText('templates.postcard') },
                            { value: 'plots', label: farmText('templates.plots') },
                            { value: 'warehouse', label: farmText('templates.warehouse') },
                            { value: 'collection', label: farmText('templates.collection') },
                        ]}
                    />
                    <pre>{shareLine}</pre>
                    <Checkbox
                        checked={hidePrivate}
                        onChange={event => setHidePrivate(event.target.checked)}
                    >
                        {farmText('hidePrivate')}
                    </Checkbox>
                    <Button type="primary" icon={<CopyOutlined />} onClick={copyShare}>
                        {farmText('copyShare')}
                    </Button>
                    <Button loading={shareLoading} onClick={generateShareCard}>
                        {farmText('generateShare')}
                    </Button>
                    {shareImage && (
                        <>
                            <img
                                className="farm-share-preview"
                                src={shareImage}
                                alt={farmText('sharePreview')}
                            />
                            <Button
                                icon={<DownloadOutlined />}
                                onClick={() =>
                                    downloadCanvasImage(shareImage, 'ecfarm-share-card.png')
                                }
                            >
                                {farmText('downloadShare')}
                            </Button>
                        </>
                    )}
                </div>
            </Modal>
        </section>
    );
};

const PlotStatusMap: React.FC<{ slots: FarmSlot[] }> = ({ slots }) => (
    <i className="farm-status-map">
        {slots.map(slot => (
            <b
                key={slot.slotIndex}
                className={`farm-status-map__dot farm-status-map__dot--${slotState(slot)}`}
            />
        ))}
    </i>
);

const FacilitySection: React.FC<{
    title: string;
    facilities: Facility[];
    empty: string;
    owned?: boolean;
}> = ({ title, facilities, empty, owned }) => (
    <section className="farm-facility-section">
        <h3>{title}</h3>
        {facilities.length ? (
            <div className="farm-workshop-grid">
                {facilities.map(facility => (
                    <article key={facility.id} className={owned ? 'is-owned' : ''}>
                        <img src={textureUrl(`facilities/item_icons/${facility.icon}`)} alt="" />
                        <strong>{playerRecordLang(facility.name)}</strong>
                        <span>
                            {owned
                                ? farmText('facilityOwnedSummary', {
                                      level: facility.level,
                                      count: facility.count,
                                  })
                                : farmText('facilityLocked')}
                        </span>
                        {owned && <small>{farmText('inOutUnavailable')}</small>}
                    </article>
                ))}
            </div>
        ) : (
            <p>{empty}</p>
        )}
    </section>
);

const ProcessingTaskSection: React.FC<{
    tasks: FarmProcessingTask[];
    sourceAvailable: boolean;
    unavailableReason?: string;
    currentTime: number;
}> = ({ tasks, sourceAvailable, unavailableReason, currentTime }) => (
    <section className="farm-processing-section">
        <div className="farm-processing-section__head">
            <div>
                <h3>{farmText('processingTasksTitle')}</h3>
                <p>{farmText('processingTasksDescription')}</p>
            </div>
            <strong>
                {sourceAvailable ? tasks.filter(task => !task.collectedAt).length : '-'}
            </strong>
        </div>
        {!sourceAvailable ? (
            <p className="farm-data-unavailable">
                {unavailableReason || farmText('processingTasksUnavailable')}
            </p>
        ) : tasks.filter(task => !task.collectedAt).length ? (
            <div className="farm-processing-grid">
                {tasks
                    .filter(task => !task.collectedAt)
                    .map(task => {
                        const status = processingTaskStatus(task, currentTime);
                        const remainingTime = formatRemainingTime(
                            task.expectedCompleteAt,
                            currentTime
                        );
                        const facility = facilityDefinition(task.facilityType);
                        const outputTexture = processingOutputTexture(task.outputItemId);
                        return (
                            <article key={task.taskId} className={`is-${status}`}>
                                <div className="farm-processing-grid__icon">
                                    {facility ? (
                                        <img
                                            src={textureUrl(
                                                `facilities/item_icons/${facility.icon}`
                                            )}
                                            alt={facilityDisplayName(task.facilityType)}
                                        />
                                    ) : outputTexture ? (
                                        <img src={outputTexture} alt="" />
                                    ) : (
                                        <span>?</span>
                                    )}
                                </div>
                                <div className="farm-processing-grid__machine">
                                    <strong>{facilityDisplayName(task.facilityType)}</strong>
                                    <span>
                                        {farmText('processingMachine', {
                                            id: task.facilityInstanceId,
                                        })}
                                    </span>
                                </div>
                                <strong className="farm-processing-grid__output">
                                    {outputTexture && <img src={outputTexture} alt="" />}
                                    {farmText('processingOutput', {
                                        item: itemDisplayName(task.outputItemId),
                                        amount: formatNumber(task.outputAmount),
                                    })}
                                </strong>
                                <span className="farm-processing-grid__status">
                                    {farmText(`processingStatus.${status}`)}
                                </span>
                                <small>
                                    {remainingTime
                                        ? farmText('processingRemaining', { time: remainingTime })
                                        : status === 'ready'
                                          ? farmText('processingReadyHint')
                                          : status === 'collected'
                                            ? farmText('processingCollectedHint')
                                            : farmText('processingTimeUnavailable')}
                                </small>
                            </article>
                        );
                    })}
            </div>
        ) : (
            <p className="farm-processing-empty">{farmText('processingTasksEmpty')}</p>
        )}
    </section>
);

export default FarmVisitorPage;
