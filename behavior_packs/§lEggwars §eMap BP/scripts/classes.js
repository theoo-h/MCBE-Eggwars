import * as server from '@minecraft/server';
import * as Util from 'utils';
const utils = new Util.Utils();
const world = server.world;
const dimension = world.getDimension('overworld');

export class Generator {
    constructor(ore, level_def, blockVector) {
        this.ore = ore;
        this.level = level_def;
        this.level_def = level_def;
        this.blockVector = blockVector;
        this.signVector = utils.createVector(blockVector.x, blockVector.y + 1, blockVector.z);
    }
    init() {
        if (dimension.getBlock(this.signVector) == undefined) {
            utils.log('N0 SE ENCONTRO EL SIGN EN EL GENERADOR: ', this.ore, ' ', utils.vecToString(this.signVector));
            return;
        }
        const signShit = dimension.getBlock(this.signVector).permutation.getState('facing_direction');
        if ([0, 1, 2, 3].includes(signShit))
            this.spawnVector = utils.createVector(this.blockVector.x + 0.5, this.blockVector.y + 0.7, this.blockVector.z + 0.5);
        else if ([4, 5].includes(signShit))
            this.spawnVector = utils.createVector(this.blockVector.x + 0.5, this.blockVector.y + 0.7, this.blockVector.z + 0.5);
    }
    upgrade() {
        this.level++;
    }
    reset() {
        this.level = this.level_def;
    }
}
export class PlayDataBase {
    static teams = [
        'red',
        'blue',
        'green',
        'yellow'
    ];
    static upgradePrices = {
        'iron_ingot': [
            [30, 'iron_ingot'],
            [20, 'iron_ingot'],
            [40, 'iron_ingot'],
            [24, 'gold_ingot'],
        ],
        'gold_ingot': [
            [20, 'gold_ingot'],
            [12, 'gold_ingot'],
            [24, 'gold_ingot'],
            [25, 'diamond'],
        ],
        'diamond': [
            [15, 'diamond'],
            [28, 'diamond'],
            [32, 'diamond'],
            [64, 'diamond'],
        ],
    };
    static generators = [
        // red generators
        new Generator('gold_ingot', 1, utils.createVector(-47, 88, -60)),
        new Generator('diamond', 0, utils.createVector(-45, 88, -58)),
        new Generator('iron_ingot', 1, utils.createVector(-49, 82, -59)),
        new Generator('iron_ingot', 0, utils.createVector(-40, 82, -52)),
        // blue generators
        new Generator('gold_ingot', 1, utils.createVector(-51, 88, 60)),
        new Generator('diamond', 0, utils.createVector(-53, 88, 58)),
        new Generator('iron_ingot', 1, utils.createVector(-49, 82, 59)),
        new Generator('iron_ingot', 0, utils.createVector(-58, 82, 52)),
        // yellow generators
        new Generator('gold_ingot', 1, utils.createVector(-109, 88, -2)),
        new Generator('diamond', 0, utils.createVector(-107, 88, -4)),
        new Generator('iron_ingot', 1, utils.createVector(-108, 82, 0)),
        new Generator('iron_ingot', 0, utils.createVector(-101, 82, -9)),
        // green generators
        new Generator('gold_ingot', 1, utils.createVector(11, 88, 2)),
        new Generator('diamond', 0, utils.createVector(9, 88, 4)),
        new Generator('iron_ingot', 1, utils.createVector(10, 82, 0)),
        new Generator('iron_ingot', 0, utils.createVector(3, 82, 9)),
        // center generators
        new Generator('iron_ingot', 1, utils.createVector(-48, 82, 0)),
        new Generator('gold_ingot', 1, utils.createVector(-50, 82, 0)),
        new Generator('diamond', 1, utils.createVector(-49, 89, 1)),
        new Generator('diamond', 1, utils.createVector(-49, 89, -1)),
        new Generator('gold_ingot', 1, utils.createVector(-48, 89, 0)),
        new Generator('gold_ingot', 1, utils.createVector(-50, 89, 0))
    ];
    static spawns = {
        red: utils.createVector(-43, 82, -48),
        blue: utils.createVector(-55, 82, 48),
        yellow: utils.createVector(-97, 82, -6),
        green: utils.createVector(-1, 82, 6),
    };
    constructor() {}
}