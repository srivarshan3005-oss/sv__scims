package com.scims.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.scims.exception.BadRequestException;
import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;

class GeoServiceTest {
    @Test void coordinateRangeIsEnforced() {
        assertDoesNotThrow(() -> GeoService.checkCoords(11.0, 77.0));
        assertThrows(BadRequestException.class, () -> GeoService.checkCoords(91, 0));
        assertThrows(BadRequestException.class, () -> GeoService.checkCoords(0, -181));
        assertThrows(BadRequestException.class, () -> GeoService.checkCoords(Double.NaN, 0));
    }

    @Test void placeIsBuiltOnlyFromProviderFields() throws Exception {
        String json = "{\"lat\":\"11.0168\",\"lon\":\"76.9558\",\"display_name\":\"Some Road, Town\",\"address\":{\"road\":\"Some Road\",\"suburb\":\"Ward\",\"postcode\":\"641001\"}}";
        GeoService.Place p = GeoService.toPlace(new ObjectMapper().readTree(json));
        assertEquals(11.0168, p.latitude(), 1e-9);
        assertEquals("Ward", p.locality());
        assertEquals("641001", p.postalCode());
    }

    @Test void missingAddressPartsStayNull() throws Exception {
        GeoService.Place p = GeoService.toPlace(new ObjectMapper().readTree("{\"lat\":\"1\",\"lon\":\"2\",\"display_name\":\"X\"}"));
        assertNull(p.road()); assertNull(p.locality()); assertNull(p.postalCode());
    }
}
