import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
    assessFaceQuality,
    classifyGazeZones,
    mapCalibratedPoint,
} from "../../src/core/vision/gazeMath.ts";

describe("gazeMath — mapeamento calibrado", () => {
    it("mapeia centro/esquerda/direita com calibração de 3 pontos", () => {
        const cal = {
            center: { x: 0.5, y: 0.0 },
            left: { x: 0.62, y: 0.0 },
            right: { x: 0.38, y: 0.0 },
        };

        const pCenter = mapCalibratedPoint(0.5, 0, cal, false);
        const pLeft = mapCalibratedPoint(0.62, 0, cal, false);
        const pRight = mapCalibratedPoint(0.38, 0, cal, false);

        assert.ok(Math.abs(pCenter.x - 0.5) < 0.01);
        assert.ok(pLeft.x < 0.15, `esperava esquerda < 0.15, veio ${pLeft.x}`);
        assert.ok(pRight.x > 0.85, `esperava direita > 0.85, veio ${pRight.x}`);
    });

    it("mapeia eixo vertical (cima/baixo) com calibração de 5 pontos e suporta invertY", () => {
        const cal = {
            center: { x: 0.5, y: 0.0 },
            up: { x: 0.5, y: -0.02 },
            down: { x: 0.5, y: 0.02 },
        };

        const pUp = mapCalibratedPoint(0.5, -0.02, cal, false);
        const pDown = mapCalibratedPoint(0.5, 0.02, cal, false);
        const pUpInverted = mapCalibratedPoint(0.5, -0.02, cal, true);

        assert.ok(pUp.y < 0.2, `esperava cima < 0.2, veio ${pUp.y}`);
        assert.ok(pDown.y > 0.8, `esperava baixo > 0.8, veio ${pDown.y}`);
        assert.ok(pUpInverted.y > 0.8, `esperava invertY > 0.8, veio ${pUpInverted.y}`);
    });
});

describe("gazeMath — zonas e histerese", () => {
    it("gera zonas left, center, right, up e down corretamente", () => {
        assert.equal(classifyGazeZones(0.2, 0.5, "center", "center").zone, "left");
        assert.equal(classifyGazeZones(0.5, 0.5, "center", "center").zone, "center");
        assert.equal(classifyGazeZones(0.8, 0.5, "center", "center").zone, "right");
        assert.equal(classifyGazeZones(0.5, 0.2, "center", "center").zone, "up");
        assert.equal(classifyGazeZones(0.5, 0.8, "center", "center").zone, "down");
    });

    it("mantém zona anterior dentro da faixa de histerese", () => {
        // dx = -0.09 está entre -0.11 e -0.065 -> mantém "left"
        const res = classifyGazeZones(0.41, 0.5, "left", "center");
        assert.equal(res.horizontalZone, "left");
    });
});

describe("gazeMath — alertas de qualidade do rastreamento", () => {
    it("retorna null quando rosto e luz estão adequados", () => {
        const res = assessFaceQuality({ minX: 0.3, maxX: 0.7, minY: 0.2, maxY: 0.8 }, 120);
        assert.equal(res, null);
    });

    it("detecta rosto muito longe, muito perto, fora do centro e pouca luz", () => {
        assert.equal(
            assessFaceQuality({ minX: 0.45, maxX: 0.55, minY: 0.4, maxY: 0.6 }, 120)?.code,
            "too_far"
        );
        assert.equal(
            assessFaceQuality({ minX: 0.1, maxX: 0.9, minY: 0.1, maxY: 0.9 }, 120)?.code,
            "too_close"
        );
        assert.equal(
            assessFaceQuality({ minX: 0.0, maxX: 0.2, minY: 0.3, maxY: 0.7 }, 120)?.code,
            "off_center"
        );
        assert.equal(
            assessFaceQuality({ minX: 0.3, maxX: 0.7, minY: 0.2, maxY: 0.8 }, 20)?.code,
            "low_light"
        );
    });
});
