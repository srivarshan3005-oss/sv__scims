package com.scims.service;

import com.scims.exception.BadRequestException;
import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;

class DraftAndAreaServiceTest {
    @Test void acceptsAValidBox() {
        assertDoesNotThrow(() -> DraftAndAreaService.validate(new DraftAndAreaService.AreaInput("Ward 1", 10.9, 11.1, 76.9, 77.1, true)));
    }
    @Test void rejectsInvertedOrOutOfRangeBoxes() {
        assertThrows(BadRequestException.class, () -> DraftAndAreaService.validate(new DraftAndAreaService.AreaInput("x", 11.1, 10.9, 76.9, 77.1, true)));
        assertThrows(BadRequestException.class, () -> DraftAndAreaService.validate(new DraftAndAreaService.AreaInput("x", 10, 95, 76, 77, true)));
        assertThrows(BadRequestException.class, () -> DraftAndAreaService.validate(new DraftAndAreaService.AreaInput(" ", 10, 11, 76, 77, true)));
    }
}
