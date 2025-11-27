import * as server from '@minecraft/server';
const world = server.world;
const dimension = world.getDimension('overworld');

export class Utils {
    constructor() { }
    getValues(object) {
        return Object.values(object);
    }
    tellrawParser(selector, text) {
        const selectorRegex = /(@[a-zA-Z_]+(\[[^\]]+\])?)\b/g;
        let parts = [];
        let lastIndex = 0;
        let match;
        while ((match = selectorRegex.exec(text)) !== null) {
            if (match.index > lastIndex) {
                const beforeText = text.substring(lastIndex, match.index);
                parts.push({
                    text: beforeText,
                });
            }
            const selectorWithArgs = match[1];
            const selectorObj = {
                selector: selectorWithArgs,
            };
            parts.push(selectorObj);
            lastIndex = match.index + match[0].length;
        }
        if (lastIndex < text.length) {
            const remainingText = text.substring(lastIndex);
            parts.push({
                text: remainingText,
            });
        }
        const commandBody = parts
            .map((part) => {
            if (part.selector) {
                return `{"selector":"${part.selector}"}`;
            }
            else {
                return `{"text":"${part.text}"}`;
            }
        })
            .join(',');
        const finalCommand = `tellraw ${selector} {"rawtext":[${commandBody}]}`;
        this.runCommand(finalCommand);
    }
    runCommand(command = "") {
        world.getDimension('overworld').runCommand(command);
    }
    setBlock(pos, block, states, destroy = true) {
        if (typeof block == "string") {
            if (states == undefined)
                states = '[]';
            let des = '';
            if (destroy)
                des = 'destroy';
            else
                des = '';
            const command = `setblock ${pos.x} ${pos.y} ${pos.z} ${block} ${states} ${des}`;
            this.runCommand(command);
        }
        else {
            dimension.fillBlocks(pos, pos, block);
        }
    }
    formatLocation(vector) {
        return `${vector.x} ${vector.y} ${vector.z}`;
    }
    // fuck u documentation, vector3 is useless in scripting
    createVector(dx, dy, dz) {
        return {
            x: dx,
            y: dy,
            z: dz
        };
    }
    getListValues(list) {
        let i = 0;
        let result = '';
        while (i < list.length) {
            const layer = list[i];
            const values = Object.values(layer);
            result += `[${values}], `;
            i++;
        }
        return result;
    }
    log(...text) {
        this.tellrawParser(`@a`, text.join(''));
    }
    vecToString(vec) {
        return vec.x.toString() + '_' + vec.y.toString() + '_' + vec.z.toString();
    }
    clamp(value, min, max) {
        return Math.min(Math.max(value, min), max);
    }
    randomFromRange(min, max) {
        return Math.floor(Math.random() * (Math.max(min, max) - Math.min(min, max) + 1)) + Math.min(min, max);
    }
}
