// SPDX-License-Identifier: MPL-2.0
// Fasan Spiele – Phase 0: Probe-Brett und Leistungstest. Misst, ob ein animiertes Brett im Browser flüssig läuft (Bildabstände
// aus den Bild-Rückrufen der Engine, Startzeit seit Navigationsbeginn). Kein Spiel, nur Messung. MPL-2.0
import 'dart:async';
import 'dart:convert';
import 'dart:js_interop';
import 'dart:js_interop_unsafe';
import 'dart:math' as math;

import 'package:flutter/material.dart';
import 'package:flutter/scheduler.dart';
import 'package:flutter/services.dart';
import 'package:web/web.dart' as web;

const _bg = Color(0xFFF4F2EE);
const _ink = Color(0xFF1B1B1A);
const _signal = Color(0xFFC2410C);
const _blue = Color(0xFF1D4E89);
const _wasm = bool.fromEnvironment('dart.tool.dart2wasm');

late final double startMs;
double? firstFrameMs;

void main() {
  startMs = web.window.performance.now(); // Zeit seit Navigationsbeginn, wenn Dart startet
  runApp(const ProbeApp());
  SchedulerBinding.instance.addPostFrameCallback((_) {
    firstFrameMs = web.window.performance.now();
    globalContext['fasanErstesBild'] = firstFrameMs!.toJS; // für den Ladetest
  });
}

class ProbeApp extends StatelessWidget {
  const ProbeApp({super.key});
  @override
  Widget build(BuildContext context) => MaterialApp(
    title: 'Fasan Spiele – Proben',
    debugShowCheckedModeBanner: false,
    theme: ThemeData(
      colorSchemeSeed: _signal,
      scaffoldBackgroundColor: _bg,
      useMaterial3: true,
    ),
    home: const BoardPage(),
  );
}

/// Vier in einer Reihe als Probe: Antippen lässt einen Stein fallen. Der Leistungstest spielt automatisch.
class BoardPage extends StatefulWidget {
  const BoardPage({super.key});
  @override
  State<BoardPage> createState() => _BoardPageState();
}

class _Drop {
  _Drop(this.col, this.row, this.color, this.ctrl);
  final int col, row;
  final Color color;
  final AnimationController ctrl;
}

class _BoardPageState extends State<BoardPage> with TickerProviderStateMixin {
  static const cols = 7, rows = 6;
  final List<List<Color?>> cells = List.generate(
    cols,
    (_) => List.filled(rows, null),
  );
  final List<_Drop> drops = [];
  bool red = true;
  String? report;
  bool running = false;

  @override
  void initState() {
    super.initState();
    // ?auto=1 startet den Leistungstest sofort (automatische Läufe in der Cloud)
    if (Uri.base.queryParameters['auto'] == '1') {
      WidgetsBinding.instance.addPostFrameCallback((_) => runTest());
    }
  }

  void drop(int c) {
    final row = cells[c].indexWhere((x) => x == null);
    if (row < 0) {
      HapticFeedback.heavyImpact();
      return;
    }
    final color = red ? _signal : _blue;
    red = !red;
    cells[c][row] = color;
    final ctrl = AnimationController(
      vsync: this,
      duration: Duration(milliseconds: 220 + (rows - row) * 30),
    );
    final d = _Drop(c, row, color, ctrl);
    setState(() => drops.add(d));
    ctrl.forward().whenComplete(() {
      HapticFeedback.lightImpact();
      if (mounted) setState(() => drops.remove(d));
      ctrl.dispose();
    });
  }

  void clear() => setState(() {
    for (final c in cells) {
      c.fillRange(0, rows, null);
    }
  });

  Future<void> runTest() async {
    setState(() {
      running = true;
      report = null;
    });
    final mq = MediaQuery.of(context);
    final rec = _FrameRecorder()..start();
    final rnd = math.Random(7);
    final phases = <String, Map<String, num>>{};
    Future<void> phase(String name, Duration len, Duration every) async {
      rec.mark();
      final end = DateTime.now().add(len);
      while (DateTime.now().isBefore(end)) {
        if (cells.every((c) => c.every((x) => x != null))) clear();
        drop(rnd.nextInt(cols));
        await Future<void>.delayed(every);
      }
      await Future<void>.delayed(const Duration(milliseconds: 400));
      phases[name] = rec.summary();
    }

    await Future<void>.delayed(const Duration(milliseconds: 500));
    rec.mark();
    await Future<void>.delayed(const Duration(seconds: 3));
    phases['ruhe'] = rec.summary();
    await phase(
      'einzeln',
      const Duration(seconds: 8),
      const Duration(milliseconds: 400),
    );
    await phase(
      'dicht',
      const Duration(seconds: 8),
      const Duration(milliseconds: 60),
    );
    rec.stop();
    final r = {
      'probe': 'brett-v1',
      'zeit': DateTime.now().toIso8601String(),
      'wasm': _wasm,
      'wasmErzwungen': Uri.base.queryParameters['wasm'] == '1',
      'speicherNeu': web.window.performance.getEntriesByType('navigation').toDart.isNotEmpty
          ? (web.window.performance.getEntriesByType('navigation').toDart.first as web.PerformanceNavigationTiming).transferSize > 0
          : null,
      'startBisErstesBildMs': firstFrameMs?.round(),
      'dartStartMs': startMs.round(),
      'browser': web.window.navigator.userAgent,
      'bildschirm':
          '${mq.size.width.round()}x${mq.size.height.round()} @${mq.devicePixelRatio}',
      'phasen': phases,
    };
    setState(() {
      running = false;
      report = const JsonEncoder.withIndent(' ').convert(r);
    });
    globalContext['fasanBericht'] = report!.toJS; // für den automatischen Lauf
    clear();
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        backgroundColor: _bg,
        title: const Text('Probe-Brett'),
        actions: [
          TextButton(
            onPressed: () => web.window.location.href = 'proben/',
            child: const Text('Weitere Proben'),
          ),
        ],
      ),
      body: SafeArea(
        child: Column(
          children: [
            Expanded(
              child: Padding(
                padding: const EdgeInsets.symmetric(horizontal: 12),
                child: Center(
                  child: AspectRatio(
                    aspectRatio: cols / rows,
                    child: LayoutBuilder(
                      builder: (context, box) {
                        final cell = box.maxWidth / cols;
                        return GestureDetector(
                          onTapUp: (d) => drop(
                            (d.localPosition.dx / cell).floor().clamp(
                              0,
                              cols - 1,
                            ),
                          ),
                          child: Stack(
                            children: [
                              Positioned.fill(
                                child: RepaintBoundary(
                                  child: CustomPaint(
                                    painter: _Board(cells, drops),
                                  ),
                                ),
                              ),
                              for (final d in drops)
                                AnimatedBuilder(
                                  animation: d.ctrl,
                                  builder: (_, _) {
                                    final t = Curves.bounceOut.transform(
                                      d.ctrl.value,
                                    );
                                    final y =
                                        (rows - 1 - d.row) * cell * t -
                                        cell * (1 - t);
                                    return Positioned(
                                      left: d.col * cell,
                                      top: y,
                                      width: cell,
                                      height: cell,
                                      child: _Disc(d.color),
                                    );
                                  },
                                ),
                            ],
                          ),
                        );
                      },
                    ),
                  ),
                ),
              ),
            ),
            Padding(
              padding: const EdgeInsets.all(12),
              child: Wrap(
                spacing: 12,
                runSpacing: 8,
                alignment: WrapAlignment.center,
                children: [
                  FilledButton(
                    onPressed: running ? null : runTest,
                    child: Text(
                      running ? 'Messe … (20 s)' : 'Leistungstest starten',
                    ),
                  ),
                  OutlinedButton(onPressed: clear, child: const Text('Leeren')),
                  if (report != null)
                    OutlinedButton(
                      onPressed: () =>
                          Clipboard.setData(ClipboardData(text: report!)),
                      child: const Text('Bericht kopieren'),
                    ),
                ],
              ),
            ),
            if (report != null)
              SizedBox(
                height: 180,
                child: SingleChildScrollView(
                  padding: const EdgeInsets.symmetric(horizontal: 12),
                  child: SelectableText(
                    report!,
                    style: const TextStyle(
                      fontFamily: 'monospace',
                      fontSize: 11,
                      color: _ink,
                    ),
                  ),
                ),
              ),
          ],
        ),
      ),
    );
  }
}

class _Disc extends StatelessWidget {
  const _Disc(this.color);
  final Color color;
  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.all(6),
    child: DecoratedBox(
      decoration: BoxDecoration(color: color, shape: BoxShape.circle),
    ),
  );
}

class _Board extends CustomPainter {
  _Board(this.cells, this.drops);
  final List<List<Color?>> cells;
  final List<_Drop> drops;
  @override
  void paint(Canvas canvas, Size size) {
    final cell = size.width / cells.length;
    final rows = cells.first.length;
    canvas.drawRRect(
      RRect.fromRectAndRadius(Offset.zero & size, const Radius.circular(14)),
      Paint()..color = const Color(0xFFE4DED3),
    );
    final hole = Paint()..color = _bg;
    for (var c = 0; c < cells.length; c++) {
      for (var r = 0; r < rows; r++) {
        final falling = drops.any((d) => d.col == c && d.row == r);
        final center = Offset(
          c * cell + cell / 2,
          (rows - 1 - r) * cell + cell / 2,
        );
        canvas.drawCircle(
          center,
          cell / 2 - 6,
          falling || cells[c][r] == null
              ? hole
              : (Paint()..color = cells[c][r]!),
        );
      }
    }
  }

  @override
  bool shouldRepaint(covariant _Board old) => true;
}

/// Bildabstände aus den Bild-Rückrufen (Zeitstempel der Engine je Bild).
class _FrameRecorder {
  final List<double> _gaps = [];
  Duration? _last;
  bool _on = false;
  void start() {
    _on = true;
    SchedulerBinding.instance.addPersistentFrameCallback(_cb);
    SchedulerBinding.instance.scheduleFrame();
  }

  void stop() => _on = false;
  void _cb(Duration ts) {
    if (!_on) return;
    if (_last != null) _gaps.add((ts - _last!).inMicroseconds / 1000);
    _last = ts;
    SchedulerBinding.instance
        .scheduleFrame(); // misst auch Leerlauf: Bild für Bild
  }

  void mark() {
    _gaps.clear();
    _last = null;
  }

  Map<String, num> summary() {
    if (_gaps.isEmpty) return {'bilder': 0};
    final s = [..._gaps]..sort();
    double q(double p) => s[((s.length - 1) * p).round()];
    final median = q(.5);
    return {
      'bilder': s.length,
      'proSekunde': (1000 / (s.reduce((a, b) => a + b) / s.length)).round(),
      'medianMs': double.parse(median.toStringAsFixed(1)),
      'p95Ms': double.parse(q(.95).toStringAsFixed(1)),
      'p99Ms': double.parse(q(.99).toStringAsFixed(1)),
      'ueber2Bilder': s.where((g) => g > median * 2.5).length,
      'ueber100ms': s.where((g) => g > 100).length,
    };
  }
}
