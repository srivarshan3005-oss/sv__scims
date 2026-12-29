package com.scims.dto.request;

import jakarta.validation.constraints.*;
import lombok.Data;

@Data
public class ComplaintRequest {

    @NotBlank(message = "Title is required")
    @Size(min = 5, max = 200, message = "Title must be between 5 and 200 characters")
    private String title;

    @NotBlank(message = "Description is required")
    @Size(min = 10, max = 2000, message = "Description must be between 10 and 2000 characters")
    private String description;

    @NotBlank(message = "Location is required")
    @Size(min = 3, max = 255, message = "Location must be between 3 and 255 characters")
    private String location;

    @NotNull(message = "Category is required")
    private Long categoryId;

    private String priority = "MEDIUM";

    // Location fields: all optional (citizen may deny location permission). Re-validated server-side by GeoValidator.
    private Double latitude;
    private Double longitude;
    // Accuracy radius in metres from navigator.geolocation API (coords.accuracy); kept only for source GPS
    private Double gpsAccuracy;
    // GPS | MANUAL | GPS_ADJUSTED. Defaults from the other fields when omitted (older clients).
    @Size(max = 20, message = "Invalid location source")
    private String locationSource;
    // Time the browser reported for the GPS fix
    private java.time.Instant locationCapturedAt;
    @Size(max = 150, message = "Landmark must be at most 150 characters")
    private String landmark;
    private Long subcategoryId;
    // Address parts returned by the geocoder (optional)
    @Size(max = 120) private String locality;
    @Size(max = 12) private String postalCode;
    @Size(max = 30) private String geocodeProvider;
}
