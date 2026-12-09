/**
 * The swirl's shape. The radius is normalised so that 0 is the centre of the screen and 1 is its
 * corner (half the diagonal). Beyond `edgeRadius` the picture is left untouched, so the corners keep
 * the rain still while the middle winds up.
 */
export const edgeRadius = 0.85;

export const maxTwist = 4 * Math.PI;

export const twistFactor = (radius: number): number => {
    const distance = Math.abs(radius);

    if (distance >= edgeRadius) {
        return 0;
    }

    const remaining = 1 - distance / edgeRadius;

    return remaining * remaining;
};

export const twistAngle = (radius: number, strength: number): number => strength * maxTwist * twistFactor(radius);
