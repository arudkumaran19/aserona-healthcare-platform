import 'dart:math' as math;
import 'dart:io';
import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:flutter_map/flutter_map.dart';
import 'package:latlong2/latlong.dart';
import '../../../core/constants/app_constants.dart';
import '../../../core/theme/text_styles.dart';
import '../models/transfer_models.dart';

/// Fake transparent 1x1 tile provider for test and offline environments.
class EmptyTileProvider extends TileProvider {
  EmptyTileProvider();

  static const List<int> _kTransparentImage = <int>[
    0x89,
    0x50,
    0x4E,
    0x47,
    0x0D,
    0x0A,
    0x1A,
    0x0A,
    0x00,
    0x00,
    0x00,
    0x0D,
    0x49,
    0x48,
    0x44,
    0x52,
    0x00,
    0x00,
    0x00,
    0x01,
    0x00,
    0x00,
    0x00,
    0x01,
    0x08,
    0x06,
    0x00,
    0x00,
    0x00,
    0x1F,
    0x15,
    0xC4,
    0x89,
    0x00,
    0x00,
    0x00,
    0x0A,
    0x49,
    0x44,
    0x41,
    0x54,
    0x78,
    0x9C,
    0x63,
    0x00,
    0x01,
    0x00,
    0x00,
    0x05,
    0x00,
    0x01,
    0x0D,
    0x0A,
    0x2D,
    0xB4,
    0x00,
    0x00,
    0x00,
    0x00,
    0x49,
    0x45,
    0x4E,
    0x44,
    0xAE,
    0x42,
    0x60,
    0x82,
  ];

  @override
  ImageProvider getImage(TileCoordinates coordinates, TileLayer options) {
    return MemoryImage(Uint8List.fromList(_kTransparentImage));
  }
}

class TransferLiveMapWidget extends StatefulWidget {
  static TileProvider? defaultTileProvider;
  static void Function(TileImage tile, Object error, StackTrace? stackTrace)?
      defaultErrorTileCallback;

  final LatLng sourceCoords;
  final String sourceFacilityName;
  final LatLng destinationCoords;
  final String destinationFacilityName;
  final LatLng? vehicleCoords;
  final List<RouteWaypoint> waypoints;
  final double? distanceKm;
  final double? durationMinutes;
  final String status;
  final bool isSimulated;
  final DateTime? lastLocationAt;
  final TileProvider? tileProvider;
  final void Function(TileImage tile, Object error, StackTrace? stackTrace)?
      errorTileCallback;

  const TransferLiveMapWidget({
    super.key,
    required this.sourceCoords,
    required this.sourceFacilityName,
    required this.destinationCoords,
    required this.destinationFacilityName,
    this.vehicleCoords,
    this.waypoints = const [],
    this.distanceKm,
    this.durationMinutes,
    required this.status,
    this.isSimulated = false,
    this.lastLocationAt,
    this.tileProvider,
    this.errorTileCallback,
  });

  @override
  State<TransferLiveMapWidget> createState() => _TransferLiveMapWidgetState();
}

class _TransferLiveMapWidgetState extends State<TransferLiveMapWidget> {
  final MapController _mapController = MapController();

  int _findClosestWaypointIndex(LatLng vehicle, List<LatLng> pts) {
    if (pts.isEmpty) return 0;
    int bestIdx = 0;
    double bestDist = double.infinity;
    for (int i = 0; i < pts.length; i++) {
      final p = pts[i];
      final d = (p.latitude - vehicle.latitude) * (p.latitude - vehicle.latitude) +
          (p.longitude - vehicle.longitude) * (p.longitude - vehicle.longitude);
      if (d < bestDist) {
        bestDist = d;
        bestIdx = i;
      }
    }
    return bestIdx;
  }

  double _calculateHeading(LatLng from, LatLng to) {
    final dLon = (to.longitude - from.longitude) * (math.pi / 180.0);
    final lat1 = from.latitude * (math.pi / 180.0);
    final lat2 = to.latitude * (math.pi / 180.0);
    final y = math.sin(dLon) * math.cos(lat2);
    final x = math.cos(lat1) * math.sin(lat2) -
        math.sin(lat1) * math.cos(lat2) * math.cos(dLon);
    final brng = ((math.atan2(y, x) * 180.0) / math.pi + 360.0) % 360.0;
    return brng;
  }

  bool get _hasValidCoords =>
      widget.sourceCoords.latitude != 0 &&
      widget.sourceCoords.longitude != 0 &&
      widget.destinationCoords.latitude != 0 &&
      widget.destinationCoords.longitude != 0;

  List<LatLng> get _polylinePoints {
    final pts = <LatLng>[widget.sourceCoords];
    for (final wp in widget.waypoints) {
      if (wp.latitude != 0 && wp.longitude != 0) {
        pts.add(LatLng(wp.latitude, wp.longitude));
      }
    }
    pts.add(widget.destinationCoords);
    return pts;
  }

  LatLng get _initialCenter {
    if (widget.vehicleCoords != null &&
        widget.vehicleCoords!.latitude != 0 &&
        widget.vehicleCoords!.longitude != 0) {
      return widget.vehicleCoords!;
    }
    if (_hasValidCoords) {
      return LatLng(
        (widget.sourceCoords.latitude + widget.destinationCoords.latitude) / 2,
        (widget.sourceCoords.longitude + widget.destinationCoords.longitude) /
            2,
      );
    }
    return const LatLng(
      AppConstants.sriLankaCenterLatitude,
      AppConstants.sriLankaCenterLongitude,
    );
  }

  void _fitBounds() {
    if (!_hasValidCoords) return;
    final pts = <LatLng>[widget.sourceCoords];
    for (final wp in widget.waypoints) {
      if (wp.latitude != 0 && wp.longitude != 0) {
        pts.add(LatLng(wp.latitude, wp.longitude));
      }
    }
    pts.add(widget.destinationCoords);
    if (widget.vehicleCoords != null &&
        widget.vehicleCoords!.latitude != 0 &&
        widget.vehicleCoords!.longitude != 0) {
      pts.add(widget.vehicleCoords!);
    }
    if (pts.length >= 2) {
      try {
        final bounds = LatLngBounds.fromPoints(pts);
        _mapController.fitCamera(
          CameraFit.bounds(
            bounds: bounds,
            padding: const EdgeInsets.all(40),
          ),
        );
      } catch (_) {}
    }
  }

  @override
  void didUpdateWidget(TransferLiveMapWidget oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (widget.vehicleCoords != oldWidget.vehicleCoords ||
        widget.waypoints.length != oldWidget.waypoints.length) {
      WidgetsBinding.instance.addPostFrameCallback((_) => _fitBounds());
    }
  }

  bool get _isTestEnvironment {
    if (kIsWeb) return false;
    try {
      return Platform.environment.containsKey('FLUTTER_TEST');
    } catch (_) {
      return false;
    }
  }

  TileProvider get _effectiveTileProvider {
    if (widget.tileProvider != null) return widget.tileProvider!;
    if (TransferLiveMapWidget.defaultTileProvider != null) {
      return TransferLiveMapWidget.defaultTileProvider!;
    }
    if (_isTestEnvironment) {
      return EmptyTileProvider();
    }
    return NetworkTileProvider(
      headers: const {'User-Agent': 'com.aserona.mobile'},
    );
  }

  void Function(TileImage, Object, StackTrace?)
      get _effectiveErrorTileCallback {
    return widget.errorTileCallback ??
        TransferLiveMapWidget.defaultErrorTileCallback ??
        (tile, error, stackTrace) {
          // Gracefully absorb tile error without throwing
        };
  }

  Widget _buildTelemetryPill() {
    if (widget.isSimulated) {
      return Container(
        padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
        decoration: BoxDecoration(
          color: AppColors.statusInTransit.withOpacity(0.18),
          borderRadius: BorderRadius.circular(4),
          border: Border.all(color: AppColors.statusInTransit.withOpacity(0.4)),
        ),
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            const Icon(Icons.science_outlined,
                size: 10, color: AppColors.statusInTransit),
            const SizedBox(width: 4),
            Text(
              'Simulated / Demo Mode',
              style: AppTextStyles.badge.copyWith(
                color: AppColors.statusInTransit,
                fontSize: 9,
                fontWeight: FontWeight.bold,
              ),
            ),
          ],
        ),
      );
    }

    if (widget.lastLocationAt != null) {
      final diff = DateTime.now().difference(widget.lastLocationAt!);
      final isStale = diff.inSeconds > 60;
      final pillColor =
          isStale ? AppColors.statusRequested : AppColors.statusDelivered;
      return Container(
        padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
        decoration: BoxDecoration(
          color: pillColor.withOpacity(0.18),
          borderRadius: BorderRadius.circular(4),
          border: Border.all(color: pillColor.withOpacity(0.4)),
        ),
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            Container(
              width: 5,
              height: 5,
              decoration: BoxDecoration(
                color: pillColor,
                shape: BoxShape.circle,
              ),
            ),
            const SizedBox(width: 4),
            Text(
              isStale
                  ? 'Last Known GPS (Stale • ${diff.inMinutes}m ago)'
                  : 'Live GPS Connected',
              style: AppTextStyles.badge.copyWith(
                color: pillColor,
                fontSize: 9,
                fontWeight: FontWeight.bold,
              ),
            ),
          ],
        ),
      );
    }

    return const SizedBox.shrink();
  }

  Marker _buildVehicleMarker(List<LatLng> polylines) {
    final idx = _findClosestWaypointIndex(widget.vehicleCoords!, polylines);
    final nextPt = idx < polylines.length - 1
        ? polylines[idx + 1]
        : widget.destinationCoords;
    final headingDeg = _calculateHeading(widget.vehicleCoords!, nextPt);
    final headingRad = headingDeg * (math.pi / 180.0);

    return Marker(
      point: widget.vehicleCoords!,
      width: 56,
      height: 56,
      child: Tooltip(
        message:
            'Field Officer Courier (Live GPS • Bearing ${headingDeg.round()}°)',
        child: Stack(
          alignment: Alignment.center,
          children: [
            // Pulsing radar wave ring
            Container(
              width: 54,
              height: 54,
              decoration: BoxDecoration(
                shape: BoxShape.circle,
                color: AppColors.secondary.withOpacity(0.28),
              ),
            ),
            // Heading Directional Arrow Pointer (PickMe/Uber)
            Transform.rotate(
              angle: headingRad,
              child: Align(
                alignment: Alignment.topCenter,
                child: Container(
                  width: 0,
                  height: 0,
                  margin: const EdgeInsets.only(top: 2),
                  decoration: const BoxDecoration(
                    border: Border(
                      left: BorderSide(color: Colors.transparent, width: 5),
                      right: BorderSide(color: Colors.transparent, width: 5),
                      bottom: BorderSide(color: AppColors.primary, width: 8),
                    ),
                  ),
                ),
              ),
            ),
            // Vehicle Badge
            Container(
              width: 38,
              height: 38,
              decoration: BoxDecoration(
                gradient: const LinearGradient(
                  colors: [AppColors.primary, AppColors.secondary],
                  begin: Alignment.topLeft,
                  end: Alignment.bottomRight,
                ),
                shape: BoxShape.circle,
                border: Border.all(color: Colors.white, width: 2),
                boxShadow: [
                  BoxShadow(
                    color: AppColors.secondary.withOpacity(0.6),
                    blurRadius: 10,
                  ),
                ],
              ),
              child: const Icon(
                Icons.local_shipping_rounded,
                color: Colors.white,
                size: 20,
              ),
            ),
          ],
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final polylines = _polylinePoints;
    final isTransit = widget.status.toLowerCase() == 'intransit';

    return Container(
      height: 380,
      width: double.infinity,
      clipBehavior: Clip.antiAlias,
      decoration: BoxDecoration(
        color:
            AppColors.surface, // Plain background fallback if tiles unreachable
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: AppColors.border),
        boxShadow: [
          BoxShadow(
            color: Colors.black.withOpacity(0.3),
            blurRadius: 12,
            offset: const Offset(0, 4),
          ),
        ],
      ),
      child: Stack(
        children: [
          // Underlying grid pattern indicating route layout even if tile server is offline
          Positioned.fill(
            child: Container(
              color: AppColors.surfaceHighlight.withOpacity(0.4),
            ),
          ),

          // Flutter Map with OpenStreetMap tiles
          FlutterMap(
            mapController: _mapController,
            options: MapOptions(
              initialCenter: _initialCenter,
              initialZoom: AppConstants.sriLankaDefaultZoom,
              onMapReady: _fitBounds,
              interactionOptions: const InteractionOptions(
                flags: InteractiveFlag.all & ~InteractiveFlag.rotate,
              ),
            ),
            children: [
              // OpenStreetMap TileLayer with fallback handling
              TileLayer(
                urlTemplate: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
                userAgentPackageName: 'com.aserona.mobile',
                tileProvider: _effectiveTileProvider,
                errorTileCallback: _effectiveErrorTileCallback,
                tileBuilder: (context, tileWidget, tile) {
                  // Ensure if tile fails to load or offline, it gracefully blends
                  return tileWidget;
                },
              ),

              // PickMe/Uber Style Dual-Corridor Polyline Layer
              PolylineLayer(
                polylines: <Polyline>[
                  if (widget.vehicleCoords != null && polylines.length >= 2) ...[
                    // 1. Completed Traveled Path (dimmed subtle road)
                    Polyline(
                      points: <LatLng>[
                        ...polylines.sublist(
                            0,
                            math.min(
                                polylines.length,
                                _findClosestWaypointIndex(
                                        widget.vehicleCoords!, polylines) +
                                    1)),
                        widget.vehicleCoords!,
                      ],
                      strokeWidth: 4.0,
                      color: AppColors.textMuted.withOpacity(0.45),
                    ),
                    // 2. Remaining Corridor Outer Halo (glowing transit path)
                    Polyline(
                      points: <LatLng>[
                        widget.vehicleCoords!,
                        ...polylines.sublist(
                            math.min(
                                polylines.length - 1,
                                _findClosestWaypointIndex(
                                    widget.vehicleCoords!, polylines))),
                      ],
                      strokeWidth: 9.0,
                      color: AppColors.secondary.withOpacity(0.3),
                    ),
                    // 3. Remaining Corridor Vibrant Road Line
                    Polyline(
                      points: <LatLng>[
                        widget.vehicleCoords!,
                        ...polylines.sublist(
                            math.min(
                                polylines.length - 1,
                                _findClosestWaypointIndex(
                                    widget.vehicleCoords!, polylines))),
                      ],
                      strokeWidth: 5.0,
                      color: isTransit ? AppColors.secondary : AppColors.primary,
                      borderColor: Colors.black.withOpacity(0.35),
                      borderStrokeWidth: 1.2,
                    ),
                  ] else ...[
                    // Full Route Polyline with subtle border
                    Polyline(
                      points: polylines,
                      strokeWidth: 4.5,
                      color: isTransit ? AppColors.secondary : AppColors.primary,
                      borderColor: Colors.black.withOpacity(0.25),
                      borderStrokeWidth: 1.5,
                    ),
                  ],
                ],
              ),

              // Markers Layer: Source Depot, Destination Shortage Center, and Moving Vehicle
              MarkerLayer(
                markers: [
                  // 1. Source Facility Marker (Depot)
                  Marker(
                    point: widget.sourceCoords,
                    width: 44,
                    height: 44,
                    child: Tooltip(
                      message: 'Depot: ${widget.sourceFacilityName}',
                      child: Container(
                        decoration: BoxDecoration(
                          color: AppColors.primary,
                          shape: BoxShape.circle,
                          border: Border.all(color: Colors.white, width: 2),
                          boxShadow: [
                            BoxShadow(
                              color: AppColors.primary.withOpacity(0.4),
                              blurRadius: 8,
                            ),
                          ],
                        ),
                        child: const Icon(
                          Icons.local_hospital_rounded,
                          color: Colors.white,
                          size: 22,
                        ),
                      ),
                    ),
                  ),

                  // 2. Destination Facility Marker (Shortage Center)
                  Marker(
                    point: widget.destinationCoords,
                    width: 44,
                    height: 44,
                    child: Tooltip(
                      message: 'Destination: ${widget.destinationFacilityName}',
                      child: Container(
                        decoration: BoxDecoration(
                          color: AppColors.statusRejected,
                          shape: BoxShape.circle,
                          border: Border.all(color: Colors.white, width: 2),
                          boxShadow: [
                            BoxShadow(
                              color: AppColors.statusRejected.withOpacity(0.4),
                              blurRadius: 8,
                            ),
                          ],
                        ),
                        child: const Icon(
                          Icons.location_on_rounded,
                          color: Colors.white,
                          size: 24,
                        ),
                      ),
                    ),
                  ),

                  // 3. Moving Field Officer Vehicle Marker (Uber/PickMe style heading)
                  if (widget.vehicleCoords != null)
                    _buildVehicleMarker(polylines),
                ],
              ),
            ],
          ),

          // Uber-Eats-Style Floating Live Status & ETA Card
          Positioned(
            top: 12,
            left: 12,
            right: 12,
            child: Container(
              padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
              decoration: BoxDecoration(
                color: AppColors.surface.withOpacity(0.92),
                borderRadius: BorderRadius.circular(12),
                border: Border.all(color: AppColors.border),
                boxShadow: [
                  BoxShadow(
                    color: Colors.black.withOpacity(0.35),
                    blurRadius: 8,
                    offset: const Offset(0, 3),
                  ),
                ],
              ),
              child: Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  Row(
                    children: [
                      Container(
                        padding: const EdgeInsets.all(6),
                        decoration: BoxDecoration(
                          color: (isTransit
                                  ? AppColors.secondary
                                  : AppColors.primary)
                              .withOpacity(0.15),
                          borderRadius: BorderRadius.circular(8),
                        ),
                        child: Icon(
                          isTransit
                              ? Icons.local_shipping_rounded
                              : Icons.navigation_rounded,
                          color: isTransit
                              ? AppColors.secondary
                              : AppColors.primary,
                          size: 18,
                        ),
                      ),
                      const SizedBox(width: 10),
                      Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            isTransit
                                ? 'Your medicines are on the way'
                                : 'Route Transit Plan',
                            style: TextStyle(
                              color: isTransit
                                  ? AppColors.secondary
                                  : AppColors.primary,
                              fontWeight: FontWeight.bold,
                              fontSize: 12,
                            ),
                          ),
                          Text(
                            widget.distanceKm != null
                                ? '${widget.distanceKm!.toStringAsFixed(1)} km left'
                                : 'Calculating distance...',
                            style: const TextStyle(
                              color: AppColors.textPrimary,
                              fontWeight: FontWeight.w600,
                              fontSize: 13,
                            ),
                          ),
                          const SizedBox(height: 4),
                          _buildTelemetryPill(),
                        ],
                      ),
                    ],
                  ),
                  if (widget.durationMinutes != null)
                    Container(
                      padding: const EdgeInsets.symmetric(
                          horizontal: 10, vertical: 5),
                      decoration: BoxDecoration(
                        color: AppColors.surfaceHighlight,
                        borderRadius: BorderRadius.circular(8),
                      ),
                      child: Text(
                        '~${widget.durationMinutes!.toStringAsFixed(0)} mins',
                        style: const TextStyle(
                          color: AppColors.textPrimary,
                          fontWeight: FontWeight.bold,
                          fontSize: 12,
                        ),
                      ),
                    ),
                ],
              ),
            ),
          ),

          // Floating Camera Recenter & Fit Controls (Uber / PickMe style)
          if (_hasValidCoords)
            Positioned(
              top: 70,
              right: 12,
              child: Column(
                children: [
                  if (widget.vehicleCoords != null)
                    Material(
                      color: AppColors.surface.withOpacity(0.9),
                      shape: const CircleBorder(),
                      elevation: 4,
                      child: InkWell(
                        customBorder: const CircleBorder(),
                        onTap: () {
                          _mapController.move(widget.vehicleCoords!, 14.5);
                        },
                        child: const Padding(
                          padding: EdgeInsets.all(8),
                          child: Icon(Icons.my_location_rounded,
                              color: AppColors.secondary, size: 20),
                        ),
                      ),
                    ),
                  const SizedBox(height: 8),
                  Material(
                    color: AppColors.surface.withOpacity(0.9),
                    shape: const CircleBorder(),
                    elevation: 4,
                    child: InkWell(
                      customBorder: const CircleBorder(),
                      onTap: _fitBounds,
                      child: const Padding(
                        padding: EdgeInsets.all(8),
                        child: Icon(Icons.crop_free_rounded,
                            color: AppColors.textPrimary, size: 20),
                      ),
                    ),
                  ),
                ],
              ),
            ),

          // Location unavailable overlay when coordinates are (0,0) or missing
          if (!_hasValidCoords)
            Positioned.fill(
              child: Container(
                color: AppColors.surface.withOpacity(0.92),
                padding: const EdgeInsets.all(24),
                child: Column(
                  mainAxisAlignment: MainAxisAlignment.center,
                  children: [
                    const Icon(Icons.location_off_rounded,
                        size: 40, color: AppColors.textMuted),
                    const SizedBox(height: 12),
                    Text('Location unavailable',
                        style: AppTextStyles.titleMedium),
                    const SizedBox(height: 4),
                    Text(
                      'Facility coordinates or transit route data are not available.',
                      style: AppTextStyles.bodySmall,
                      textAlign: TextAlign.center,
                    ),
                  ],
                ),
              ),
            ),

          // OSM Attribution Tag
          Positioned(
            bottom: 6,
            right: 8,
            child: Container(
              padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
              decoration: BoxDecoration(
                color: Colors.black.withOpacity(0.5),
                borderRadius: BorderRadius.circular(4),
              ),
              child: const Text(
                '© OpenStreetMap',
                style: TextStyle(
                  color: AppColors.textMuted,
                  fontSize: 9,
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }
}
