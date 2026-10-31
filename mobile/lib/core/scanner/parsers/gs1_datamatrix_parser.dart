import '../models/scanner_models.dart';

class Gs1DataMatrixParser {
  static const String groupSeparator = '\x1D';

  /// Parses a raw barcode string into structured [Gs1BarcodeData].
  static Gs1BarcodeData parse(String rawInput) {
    final raw = rawInput.trim();
    if (raw.isEmpty) {
      return const Gs1BarcodeData(raw: '');
    }

    // 1. Check for bracketed syntax: (01)...(17)...(10)...
    if (raw.contains('(') && raw.contains(')')) {
      final bracketed = _parseBracketed(raw);
      if (bracketed.isGs1Compliant) return bracketed;
    }

    // 2. Check for pipe-delimited format: LOT-...|EXP-...|QTY-...
    if (raw.contains('|')) {
      final piped = _parsePipeDelimited(raw);
      if (piped != null) return piped;
    }

    // 3. Attempt GS1 continuous stream parsing with Application Identifiers
    final continuous = _parseContinuousStream(raw);
    if (continuous.isGs1Compliant) return continuous;

    // 4. Fallback for unformatted single batch or tracking code
    return Gs1BarcodeData(
      batchNumber: raw,
      isGs1Compliant: false,
      raw: raw,
    );
  }

  static Gs1BarcodeData _parseBracketed(String raw) {
    final regex = RegExp(r'\((\d{2,4})\)([^()]+)');
    final matches = regex.allMatches(raw);

    if (matches.isEmpty) {
      return Gs1BarcodeData(raw: raw);
    }

    String? gtin;
    String? batchNumber;
    DateTime? expirationDate;
    String? serialNumber;
    String? sscc;
    DateTime? productionDate;
    DateTime? packagingDate;
    DateTime? bestBeforeDate;
    final additional = <String, String>{};

    for (final m in matches) {
      final ai = m.group(1);
      final value = m.group(2)?.trim();
      if (ai == null || value == null || value.isEmpty) continue;

      switch (ai) {
        case '00':
          sscc = value;
          break;
        case '01':
          gtin = value;
          break;
        case '10':
          batchNumber = value;
          break;
        case '11':
          productionDate = _parseGs1Date(value);
          break;
        case '13':
          packagingDate = _parseGs1Date(value);
          break;
        case '15':
          bestBeforeDate = _parseGs1Date(value);
          break;
        case '17':
          expirationDate = _parseGs1Date(value);
          break;
        case '21':
          serialNumber = value;
          break;
        default:
          additional[ai] = value;
          break;
      }
    }

    final isCompliant = gtin != null || batchNumber != null || expirationDate != null || sscc != null;

    return Gs1BarcodeData(
      gtin: gtin,
      batchNumber: batchNumber,
      expirationDate: expirationDate,
      serialNumber: serialNumber,
      sscc: sscc,
      productionDate: productionDate,
      packagingDate: packagingDate,
      bestBeforeDate: bestBeforeDate,
      additionalAis: additional,
      isGs1Compliant: isCompliant,
      raw: raw,
    );
  }

  static Gs1BarcodeData? _parsePipeDelimited(String raw) {
    final parts = raw.split('|');
    String? batch;
    DateTime? exp;

    for (final part in parts) {
      final trimmed = part.trim();
      if (trimmed.startsWith('LOT-') || trimmed.startsWith('BATCH-')) {
        batch = trimmed;
      } else if (trimmed.startsWith('EXP-')) {
        final dateStr = trimmed.substring(4);
        exp = DateTime.tryParse(dateStr) ?? _parseGs1Date(dateStr);
      }
    }

    if (batch != null || exp != null) {
      return Gs1BarcodeData(
        batchNumber: batch,
        expirationDate: exp,
        isGs1Compliant: true,
        raw: raw,
      );
    }
    return null;
  }

  static Gs1BarcodeData _parseContinuousStream(String raw) {
    // Strip leading GS, AIM prefixes (]d2, ]C1, ]e0)
    var cursor = 0;
    var clean = raw;
    while (clean.isNotEmpty &&
        (clean.startsWith(groupSeparator) ||
            clean.startsWith(']d2') ||
            clean.startsWith(']C1') ||
            clean.startsWith(']e0'))) {
      if (clean.startsWith(']') && clean.length >= 3) {
        clean = clean.substring(3);
      } else {
        clean = clean.substring(1);
      }
    }

    String? gtin;
    String? batchNumber;
    DateTime? expirationDate;
    String? serialNumber;
    String? sscc;
    DateTime? productionDate;
    DateTime? packagingDate;
    DateTime? bestBeforeDate;
    final additional = <String, String>{};

    while (cursor < clean.length) {
      if (clean[cursor] == groupSeparator) {
        cursor++;
        continue;
      }

      // Check fixed length AI: 00 (SSCC-18: 18 digits)
      if (cursor + 2 <= clean.length && clean.substring(cursor, cursor + 2) == '00') {
        cursor += 2;
        if (cursor + 18 <= clean.length) {
          sscc = clean.substring(cursor, cursor + 18);
          cursor += 18;
          continue;
        }
      }

      // Check fixed length AI: 01 (GTIN-14: 14 digits)
      if (cursor + 2 <= clean.length && clean.substring(cursor, cursor + 2) == '01') {
        cursor += 2;
        if (cursor + 14 <= clean.length) {
          gtin = clean.substring(cursor, cursor + 14);
          cursor += 14;
          continue;
        }
      }

      // Check fixed length AI: 11 (Production Date YYMMDD: 6 digits)
      if (cursor + 2 <= clean.length && clean.substring(cursor, cursor + 2) == '11') {
        cursor += 2;
        if (cursor + 6 <= clean.length) {
          productionDate = _parseGs1Date(clean.substring(cursor, cursor + 6));
          cursor += 6;
          continue;
        }
      }

      // Check fixed length AI: 13 (Packaging Date YYMMDD: 6 digits)
      if (cursor + 2 <= clean.length && clean.substring(cursor, cursor + 2) == '13') {
        cursor += 2;
        if (cursor + 6 <= clean.length) {
          packagingDate = _parseGs1Date(clean.substring(cursor, cursor + 6));
          cursor += 6;
          continue;
        }
      }

      // Check fixed length AI: 15 (Best Before Date YYMMDD: 6 digits)
      if (cursor + 2 <= clean.length && clean.substring(cursor, cursor + 2) == '15') {
        cursor += 2;
        if (cursor + 6 <= clean.length) {
          bestBeforeDate = _parseGs1Date(clean.substring(cursor, cursor + 6));
          cursor += 6;
          continue;
        }
      }

      // Check fixed length AI: 17 (Expiry date YYMMDD: 6 digits)
      if (cursor + 2 <= clean.length && clean.substring(cursor, cursor + 2) == '17') {
        cursor += 2;
        if (cursor + 6 <= clean.length) {
          final dateStr = clean.substring(cursor, cursor + 6);
          expirationDate = _parseGs1Date(dateStr);
          cursor += 6;
          continue;
        }
      }

      // Check variable length AI: 10 (Batch/Lot number - up to 20 chars)
      if (cursor + 2 <= clean.length && clean.substring(cursor, cursor + 2) == '10') {
        cursor += 2;
        final nextGs = clean.indexOf(groupSeparator, cursor);
        if (nextGs != -1) {
          batchNumber = clean.substring(cursor, nextGs);
          cursor = nextGs + 1;
        } else {
          batchNumber = clean.substring(cursor);
          cursor = clean.length;
        }
        continue;
      }

      // Check variable length AI: 21 (Serial Number - up to 20 chars)
      if (cursor + 2 <= clean.length && clean.substring(cursor, cursor + 2) == '21') {
        cursor += 2;
        final nextGs = clean.indexOf(groupSeparator, cursor);
        if (nextGs != -1) {
          serialNumber = clean.substring(cursor, nextGs);
          cursor = nextGs + 1;
        } else {
          serialNumber = clean.substring(cursor);
          cursor = clean.length;
        }
        continue;
      }

      // If cannot match standard healthcare AI at cursor, break to prevent infinite loop
      break;
    }

    final isCompliant = gtin != null || batchNumber != null || expirationDate != null || sscc != null;

    return Gs1BarcodeData(
      gtin: gtin,
      batchNumber: batchNumber,
      expirationDate: expirationDate,
      serialNumber: serialNumber,
      sscc: sscc,
      productionDate: productionDate,
      packagingDate: packagingDate,
      bestBeforeDate: bestBeforeDate,
      additionalAis: additional,
      isGs1Compliant: isCompliant,
      raw: raw,
    );
  }

  /// Parses GS1 YYMMDD format into [DateTime].
  /// Note: If DD is '00', GS1 standard implies the last day of the month.
  static DateTime? _parseGs1Date(String dateStr) {
    if (dateStr.length == 6 && RegExp(r'^\d{6}$').hasMatch(dateStr)) {
      final yy = int.parse(dateStr.substring(0, 2));
      final mm = int.parse(dateStr.substring(2, 4));
      var dd = int.parse(dateStr.substring(4, 6));

      // GS1 convention: year 51-99 is 1951-1999; 00-50 is 2000-2050
      final fullYear = yy >= 51 ? 1900 + yy : 2000 + yy;

      if (mm < 1 || mm > 12) return null;

      // If DD is 00, use last day of specified month
      if (dd == 0) {
        final nextMonth = mm == 12 ? DateTime(fullYear + 1, 1, 1) : DateTime(fullYear, mm + 1, 1);
        return nextMonth.subtract(const Duration(days: 1));
      }

      try {
        return DateTime(fullYear, mm, dd);
      } catch (_) {
        return null;
      }
    }

    return DateTime.tryParse(dateStr);
  }
}
