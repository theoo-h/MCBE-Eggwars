import * as server from '@minecraft/server';
import * as serverUI from '@minecraft/server-ui';
import { Generator } from 'classes';
import * as Util from 'utils';
import { PlayDataBase } from './classes';

const world = server.world;
const system = server.system;
const dimension = world.getDimension('overworld');

let debug = true;

let inGame = false;
let placedBlocks = [];
let copyedBlock = null;

let utils = new Util.Utils();
let spawns = Object.assign({}, PlayDataBase.spawns);
let teams = Array.from(PlayDataBase.teams);
let prices = Array.from(PlayDataBase.upgradePrices);
let generators = Array.from(PlayDataBase.generators);

let curTick = 0;
system.runInterval(() => {
    if (inGame) {
        for (const generator of generators) {
            if (generator.level != 0 && curTick % getGeneratorDelay(generator.ore, generator.level) == 0)
                spawnItem(generator.ore, 1, generator.spawnVector);
        }
        // this is running every 4 ticks, because, if this run every tick, is gonna to generato too much lag
        if (curTick % 4 == 0) {
            for (const player of dimension.getPlayers()) {
                const inventory = player.getComponent('inventory');
                const container = player.getComponent('inventory').container;
                const handler = checkItemInContainer(new server.ItemStack('minecraft:wool', 1), inventory);
                if (handler[0]) {
                    for (const slot of handler[1]) {
                        const curSlot = container.getItem(slot);
                        container.setItem(slot, new server.ItemStack(`minecraft:${getPlayerColor(player)}_wool`, curSlot.amount));
                    }
                }
            }
        }
    }
    curTick++;
}, 1);
world.afterEvents.itemStartUseOn.subscribe((ev) => {
    const player = ev.source;
    const block = ev.block;
    const generatorBlocks = [
        'minecraft:iron_block',
        'minecraft:gold_block',
        'minecraft:diamond_block'
    ];
    if (block.type.id == 'minecraft:spruce_wall_sign'
        && (generatorBlocks.includes(dimension.getBlock(utils.createVector(block.location.x, block.location.y - 1, block.location.z))
            .type.id))) {
        for (const generator of generators) {
            if (utils.vecToString(utils.createVector(block.location.x, block.location.y - 1, block.location.z)) == utils.vecToString(generator.blockVector)) {
                generatorForm(utils.createVector(block.location.x, block.location.y - 1, block.location.z), player);
                break;
            }
        }
        return;
    }
    if (generatorBlocks.includes(block.type.id)) {
        for (const generator of generators) {
            if (utils.vecToString(generator.blockVector) == utils.vecToString(block.location)) {
                generatorForm(block.location, player);
                break;
            }
        }
    }
});
world.afterEvents.playerPlaceBlock.subscribe((ev) => {
    const block = ev.block;
    const player = ev.player;
    if (inGame)
        placedBlocks.push(`${block.location.x}.${block.location.y}.${block.location.z}`);
});
world.afterEvents.playerBreakBlock.subscribe((ev) => {
    const block = ev.block;
    const permutation = ev.brokenBlockPermutation;
    const player = ev.player;
    const nameTag = player.nameTag;
    if (permutation.type.id == 'eggwars:team_egg' && permutation.getState('eggwars:team') != 'null') {
        const color = permutation.getState('eggwars:team');
        if (player.hasTag(color)) {
            utils.tellrawParser(nameTag, `¡Ey, ${txtColor(color)}${nameTag}§r!, No puedes romper tu propio §ehuevo§r.`);
            utils.setBlock(block.location, permutation, block);
        }
        else {
            utils.runCommand(`summon lightning_bolt ${utils.formatLocation(utils.createVector(block.location.x, block.location.y + 3, block.location.z))}`);
            utils.runCommand(`title @a[tag=${color}] actionbar §lTu ${txtColor(color)}huevo§f ha sido §4destruido!`);
            utils.tellrawParser(`@a`, `¡El huevo ${txtColor(color)}${getColorName(color)}§f ha sido §l§4DESTRUIDO§r!\nLos integrantes de este equipo no podrán reaparecer más.`);
        }
        return;
    }
    if (inGame) {
        if (!placedBlocks.includes(`${block.location.x}.${block.location.y}.${block.location.z}`)) {
            utils.setBlock(block.location, permutation, block);
            utils.tellrawParser(nameTag, `§cSolo puedes destruir bloques colocados por jugadores`);
        }
        else {
            placedBlocks = placedBlocks.filter((b) => b !== `${block.location.x}.${block.location.y}.${block.location.z}`);
        }
    }
});
world.beforeEvents.chatSend.subscribe((ev) => {
    const sender = ev.sender;
    const msg = ev.message;

    // check commands
    if (!msg.startsWith('!'))
        return;
    ev.cancel = true;
    const command = msg.substring(1);
    if (command == 'startGame') {
        resetGame(() => {
            inGame = true;
            startGame();
        });
    }
    if (command == 'checkGame')
        utils.tellrawParser(sender.nameTag, `Game State: ${inGame}`);
    if (command == 'clearPB') {
        placedBlocks = [];
    }
    if (command == 'removePlacedBlocks') {
        let i = 0;
        while (i < placedBlocks.length) {
            const content = placedBlocks[i].split('.');
            const vec = utils.createVector(parseInt(content[0]), parseInt(content[1]), parseInt(content[2]));
            utils.setBlock(vec, 'minecraft:air', '[]');
            i++;
        }
        utils.tellrawParser(`@a`, `${sender.nameTag} ha destruido todos los bloques colocados`);
    }
    if (command.startsWith('signTest')) {
        const sign = getSign(sender.location);
        const ore = command.substring(command.indexOf(' ') + 1, command.lastIndexOf(' '));
        const level = parseInt(command.substring(command.lastIndexOf(' ') + 1));
        sign.setText(getGeneratorText(ore, level));
        sign.setWaxed();
    }
    if (command == 'test') {
        dimension.spawnItem(new server.ItemStack('minecraft:iron_ingot', 1), sender.location);
    }
    if (command == 'getPB') {
        utils.tellrawParser(sender.nameTag, utils.getListValues(placedBlocks));
    }
    if (command.startsWith('setEgg')) {
        utils.setBlock(sender.location, 'eggwars:team_egg', `["eggwars:team"="${command.substring(7)}"]`, false);
    }
    if (command.startsWith('manageTeam')) {
        const arg = command.substring(10).split(' ');
        utils.runCommand(`tag ${arg[0]} ${arg[1]} ${arg[2]}`);
    }
});
function startGame() {
    if (dimension.getPlayers().length <= 1 && !debug)
        return;
    // random team sorting
    const rnTeams = teams.sort((a, b) => {
        return Math.random() - 0.5;
    });

    var tIndex = 0;
    /**
     * This is not 100 percent random, ill explain briefly.
     * The teams array has a predetermined order,
     * and what startGame does is take that array and create a
     * new randomized one, but the players are not randomized.
     * Theres a reason for this:
     * if it were completely random, there would be many problems.
     * For example, what if there are only 2 players? Since its random,
     * theres a possibility that those 2 players could end up together.
     * Or if there are, for example, 4 players, there could be cases where
     * theres a team of 3 and one of 1, whereas the correct setup would be
     * 3 individual teams.
     * So, it iterates over the players and goes through the list of
     * randomized teams, achieving a fair pairing. for example,
     * if there are 4 players, each team gets only 1 player.
     * If there are 8, each team gets 2 players.
     * If there are 15, there will be 3 teams of 4 and one of 3, and so on.
     * 
     * this is a lot of text help
     */
    const players = world.getPlayers();

    for (let i = 0; i < players.length; i++) {
        if (tIndex >= rnTeams.length) tIndex = 0;
        const player = players[i];
        const curTeam = rnTeams[tIndex];

        // tag is used as an id
        player.addTag(curTeam);
        player.setSpawnPoint(spawns[curTeam.toString()]);
        player.teleport(spawns[curTeam.toString()]);

        tIndex++;
    }
}
function getPlayerColor(player) {
    for (const tag of player.getTags()) {
        if (teams.includes(tag))
            return tag;
    }
    return undefined;
}
function getGeneratorDelay(ore, level) {
    switch (ore) {
        case 'iron_ingot':
            if (level == 1)
                return 28;
            else if (level == 2)
                return 22;
            else if (level == 3)
                return 10;
            else if (level == 4)
                return 4;
            break;
        case 'gold_ingot':
            if (level == 1)
                return 56;
            else if (level == 2)
                return 48;
            else if (level == 3)
                return 12;
            else if (level == 4)
                return 24;
            break;
        case 'diamond':
            if (level == 1)
                return 128;
            else if (level == 2)
                return 96;
            else if (level == 3)
                return 64;
            else if (level == 4)
                return 32;
            break;
    }
}
function getGeneratorName(ore) {
    const colors = {
        'Iron': '§i',
        'Gold': '§e',
        'Diamond': '§s',
        'Emerald': '§a'
    };
    let result;
    switch (ore) {
        case 'iron_ingot':
            result = 'Iron';
            break;
        case 'gold_ingot':
            result = 'Gold';
            break;
        case 'diamond':
            result = 'Diamond';
            break;
    }
    return `${colors[result]}${result}§f`;
}
function getSpanishOre(ore, group = false) {
    let result = '';
    switch (ore) {
        case 'iron_ingot':
            result += 'Hierro';
            break;
        case 'gold_ingot':
            result += 'Oro';
            break;
        case 'diamond':
            result += 'Diamante';
            break;
    }
    if (group)
        result += 's';
    return result;
}
function generatorForm(vector, player, havesDaMoney = false) {
    let form = new serverUI.MessageFormData;
    let state = 'a nivel ';
    let generatorIndex = 0;
    let generator;
    while (generatorIndex < generators.length) {
        const curGenerator = generators[generatorIndex];
        if (utils.vecToString(curGenerator.blockVector) == utils.vecToString(vector)) {
            generator = curGenerator;
            break;
        }
        generatorIndex++;
    }
    switch (generator.level) {
        case 0:
            state = '§4roto§f';
            break;
        case 4:
            state += '§cmaximo§f';
            break;
        default:
            state += generator.level.toString();
    }
    form.title(`${getGeneratorName(generator.ore)} Generator`);
    const max = generator.level == 4;
    let price = [0, ''];
    let extra = '\nYa no puedes mejorar ese generador.';
    if (!max) {
        price = prices[generator.ore][generator.level];
        extra = `\nNecesitas ${price[0]} de ${getSpanishOre(price[1], false).toLowerCase()} para mejorar este generador.`;
        if (havesDaMoney && !max) {
            extra += '\n§cNo tienes los suficientes minerales para mejorar este generador.';
        }
    }
    form.body(`Este generador esta ${state}.${extra}`);
    if (!max || !havesDaMoney)
        form.button2('Mejorar');
    form.button1('Cancelar');
    form.show(player).then(response => {
        if (response.selection == 1 && !max) {
            const itemStack = new server.ItemStack('minecraft:' + price[1], price[0]);
            const daFunc = checkItemInContainer(itemStack, player.getComponent('minecraft:inventory'));
            const hasTheItems = daFunc[0];
            const slots = daFunc[1];
            let remaining = itemStack.amount;
            if (hasTheItems) {
                generator.upgrade();
                generators[generatorIndex] = generator;
                for (const slot of slots) {
                    const curSlot = player.getComponent('minecraft:inventory').container.getItem(slot);
                    if (curSlot.amount > remaining) {
                        player.getComponent('minecraft:inventory').container.setItem(slot, new server.ItemStack(curSlot.typeId, utils.clamp(curSlot.amount - remaining, 0, 256)));
                        break;
                    }
                    else {
                        player.getComponent('minecraft:inventory').container.setItem(slot, new server.ItemStack('minecraft:air', 1));
                        remaining -= curSlot.amount;
                    }
                }
                const sign = getSign(generator.signVector);
                sign.setText(getGeneratorText(generator.ore.replace('_ingot', ''), generator.level));
                sign.setWaxed();
                utils.runCommand(`playsound random.levelup ${player.nameTag}`);
                generatorForm(vector, player);
            }
            else {
                // no tiene los items
                generatorForm(vector, player, true);
                utils.runCommand(`playsound note.bass ${player.nameTag}`);
            }
        }
    });
}
function checkItemInContainer(item, entity) {
    var slots = entity.inventorySize;
    var container = entity.container;
    var slot = 0;
    var totalAmount = 0;
    var slotsIn = [];
    while (slot < slots) {
        if (container.getItem(slot) !== undefined && container.getItem(slot).typeId === item.typeId) {
            totalAmount += container.getItem(slot).amount;
            slotsIn.push(slot);
            if (totalAmount >= item.amount) {
                return [true, slotsIn];
            }
        }
        slot++;
    }
    return [false, [0]];
}
function resetGame(callback = undefined) {
    for (const generator of generators) {
        generator.reset();
        generator.init();
        // priv error, TODO
        // dimension.getBlock(generator.signVector).getComponent('minecraft:sign').setText(getGeneratorText(generator.ore.replace('_ingot', ''), generator.level));
        // dimension.getBlock(generator.signVector).getComponent('minecraft:sign').setWaxed();
    }
    if (callback != undefined)
        callback();
}
function txtColor(color) {
    switch (color) {
        case 'red':
            return '§c';
        case 'blue':
            return '§1';
        case 'green':
            return '§a';
        case 'yellow':
            return '§e';
        default:
            return '';
    }
}
function getSign(location) {
    return dimension.getBlock(location).getComponent('minecraft:sign');
}
function getColorName(color) {
    switch (color) {
        case 'red':
            return 'rojo';
        case 'blue':
            return 'azul';
        case 'green':
            return 'verde';
        case 'yellow':
            return 'amarillo';
        default:
            return '';
    }
}
function formatComponents(obj) {
    const result = [];
    for (const key in obj) {
        if (obj.hasOwnProperty(key)) {
            const value = obj[key];
            result.push(`"${key}"="${value}"`);
        }
    }
    return `[${result.join(', ')}]`;
}
function getGeneratorText(ore, level) {
    const oreCapital = ore.charAt(0).toUpperCase() + ore.slice(1).toLowerCase();
    let levelText;
    if (level === 0) {
        levelText = '§4Generador Roto';
    }
    else if (level > 3) {
        levelText = '§cNivel MAX';
    }
    else {
        levelText = `§sNivel ${level}`;
    }
    const message = `§e§l§k||§r§f${oreCapital}\nGenerator§e§l§k||§r§f\n${levelText}`;
    return message;
}
function getGeneratorSignData(sign) {
    const text = sign.getText();
    const colors = {
        'Iron': '§i',
        'Gold': '§e',
        'Diamond': '§s',
        'Emerald': '§a'
    };
    const ores = ['Iron', 'Gold', 'Diamond', 'Emerald'];
    const levels = ['Generador Roto', 'Nivel 1', 'Nivel 2', 'Nivel MAX'];
    let result = [];
    for (const ore of ores) {
        if (text.includes(ore)) {
            result.push(ore);
            result.push(colors[ore] + ore + '§f');
            break;
        }
    }
    for (const level of levels) {
        if (text.includes(level)) {
            result.push(level);
            break;
        }
    }
    return result;
}
function capitalize(text) {
    const words = text.split(' ');
    const result = words
        .map((word) => {
        return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
    })
        .join(' ');
    return result;
}
function log(...text) {
    utils.tellrawParser(`@a`, text.join(''));
}
function spawnItem(id, amount, vector) {
    dimension.spawnItem(new server.ItemStack(id, amount), vector);
}
