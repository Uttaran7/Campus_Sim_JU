import math

CAMPUS_ID = "main"

# World origin (0, 0, 0): center of Main Playground
LAT0 = 22.49753
LON0 = 88.37221
KX = 111320.0 * math.cos(math.radians(LAT0))
KZ = 110574.0


def proj(lat: float, lon: float) -> tuple[float, float]:
    """Project (lat, lon) to local metres: +x east, +z south."""
    return ((lon - LON0) * KX, -(lat - LAT0) * KZ)


def unproj(x: float, z: float) -> tuple[float, float]:
    return (LAT0 - z / KZ, LON0 + x / KX)


# Core walkable bounds and outer South Kolkata horizon bounds (S, W, N, E)
CORE_BBOX = (22.4940, 88.3665, 22.5050, 88.3765)
OUTER_BBOX = (22.4840, 88.3560, 22.5150, 88.3870)

CAMPUS_WAY_ID = 119068217

# Explicit OSM way name & archetype overrides where OSM is unnamed or mislabelled
WAY_NAME_OVERRIDES = {
    363679735: "Gandhi Bhavan",
    119065880: "Subarna Jayanti Bhavan",
    119067390: "Blue Earth Workshop",  # Mislabelled "Indoor Stadium" in OSM
}

# Landmarks from DESIGN.md (ordered 1..10)
LANDMARK_DEFS = [
    {
        "id": "oat",
        "name": "OAT (Open Air Theatre)",
        "lat": 22.501862,
        "lon": 88.371191,
        "kind": "zone",
        "radius": 24.0,
    },
    {
        "id": "jheel_par",
        "name": "Jheel Par",
        "lat": 22.49888145362913,
        "lon": 88.37254822595249,
        "kind": "water_zone",
        "radius": 34.0,
    },
    {
        "id": "gandhi_bhavan",
        "name": "Gandhi Bhavan",
        "lat": 22.49965953874815,
        "lon": 88.37098391312765,
        "kind": "building",
        "way_id": 363679735,
        "height": 12.0,
        "archetype": "ju_heritage",
    },
    {
        "id": "teqip",
        "name": "TEQIP Building",
        "lat": 22.499116,
        "lon": 88.370424,
        "kind": "building",
        "way_id": 119066528,
        "height": 16.0,
        "archetype": "ju_academic",
    },
    {
        "id": "aurobindo_bhavan",
        "name": "Aurobindo Bhavan",
        "lat": 22.496599,
        "lon": 88.372312,
        "kind": "building",
        "way_id": 119068224,
        "height": 13.5,
        "archetype": "ju_heritage",
    },
    {
        "id": "main_playground",
        "name": "Main Playground",
        "lat": 22.497526,
        "lon": 88.372206,
        "kind": "pitch",
        "way_id": 398561051,
        "radius": 78.0,
    },
    {
        "id": "green_zone",
        "name": "Green Zone",
        "lat": 22.498576,
        "lon": 88.370649,
        "kind": "zone",
        "radius": 28.0,
    },
    {
        "id": "subarna_jayanti",
        "name": "Subarna Jayanti Bhavan",
        "lat": 22.500853130820946,
        "lon": 88.36997215552472,
        "kind": "building",
        "way_id": 119065880,
        "height": 17.5,
        "archetype": "ju_academic",
    },
    {
        "id": "central_library",
        "name": "Central Library",
        "lat": 22.498778,
        "lon": 88.371431,
        "kind": "building",
        "way_id": 820917787,
        "height": 14.5,
        "archetype": "ju_academic",
    },
    {
        "id": "blue_earth_workshop",
        "name": "Blue Earth Workshop",
        "lat": 22.49778690399179,
        "lon": 88.37103140976477,
        "kind": "building",
        "way_id": 119067390,
        "height": 9.5,
        "archetype": "ju_workshop",
    },
]
