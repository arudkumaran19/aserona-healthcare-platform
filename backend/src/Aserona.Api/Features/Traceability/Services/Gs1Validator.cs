using System;
using System.Text.RegularExpressions;

namespace Aserona.Api.Features.Traceability.Services;

/// <summary>
/// Authoritative GS1 identifier formatting, normalization, and Mod-10 check-digit validation.
/// Complies with GS1 General Specifications for GTIN-14, GTIN-13, GTIN-12, GLN-13, and SSCC-18.
/// </summary>
public static class Gs1Validator
{
    private static readonly Regex NumericOnlyRegex = new(@"^\d+$", RegexOptions.Compiled);
    private static readonly Regex SgtinUrnRegex = new(@"^urn:epc:id:sgtin:(\d{14})\.([a-zA-Z0-9\-_./]+)$", RegexOptions.Compiled);

    /// <summary>
    /// Calculates the standard GS1 Modulo-10 check digit for an unchecksummed numeric string.
    /// In GS1, positions are weighted alternating between 3 and 1 starting from the rightmost digit (adjacent to the check digit).
    /// </summary>
    public static int CalculateCheckDigit(string digitsWithoutCheck)
    {
        if (string.IsNullOrWhiteSpace(digitsWithoutCheck) || !NumericOnlyRegex.IsMatch(digitsWithoutCheck))
        {
            throw new ArgumentException("Input must contain only numeric characters.", nameof(digitsWithoutCheck));
        }

        int sum = 0;
        int multiplier = 3;

        for (int i = digitsWithoutCheck.Length - 1; i >= 0; i--)
        {
            int digit = digitsWithoutCheck[i] - '0';
            sum += digit * multiplier;
            multiplier = multiplier == 3 ? 1 : 3;
        }

        int remainder = sum % 10;
        return remainder == 0 ? 0 : 10 - remainder;
    }

    /// <summary>
    /// Validates an entire GS1 numeric code including its final check digit.
    /// </summary>
    public static bool ValidateCheckDigit(string fullCode)
    {
        if (string.IsNullOrWhiteSpace(fullCode) || fullCode.Length < 2 || !NumericOnlyRegex.IsMatch(fullCode))
        {
            return false;
        }

        string body = fullCode[..^1];
        int expectedCheck = fullCode[^1] - '0';
        int calculated = CalculateCheckDigit(body);

        return expectedCheck == calculated;
    }

    /// <summary>
    /// Validates a GTIN (GTIN-8, GTIN-12, GTIN-13, or GTIN-14) format and check digit.
    /// </summary>
    public static bool IsValidGtin(string? gtin)
    {
        if (string.IsNullOrWhiteSpace(gtin)) return false;
        gtin = gtin.Trim();

        if (gtin.Length != 8 && gtin.Length != 12 && gtin.Length != 13 && gtin.Length != 14)
        {
            return false;
        }

        return ValidateCheckDigit(gtin);
    }

    /// <summary>
    /// Normalizes any valid GTIN (8, 12, 13, 14 digits) into a 14-digit zero-padded canonical GTIN-14 string.
    /// </summary>
    public static string ToGtin14(string gtin)
    {
        if (!IsValidGtin(gtin))
        {
            throw new ArgumentException($"Invalid GTIN '{gtin}' provided.", nameof(gtin));
        }

        return gtin.Trim().PadLeft(14, '0');
    }

    /// <summary>
    /// Validates a Global Location Number (GLN-13) format and Mod-10 check digit.
    /// </summary>
    public static bool IsValidGln(string? gln)
    {
        if (string.IsNullOrWhiteSpace(gln)) return false;
        gln = gln.Trim();

        if (gln.Length != 13) return false;
        return ValidateCheckDigit(gln);
    }

    /// <summary>
    /// Validates a Serial Shipping Container Code (SSCC-18) format and Mod-10 check digit.
    /// </summary>
    public static bool IsValidSscc(string? sscc)
    {
        if (string.IsNullOrWhiteSpace(sscc)) return false;
        sscc = sscc.Trim();

        if (sscc.Length != 18) return false;
        return ValidateCheckDigit(sscc);
    }

    /// <summary>
    /// Generates a standard GS1 EPC SGTIN URN representation.
    /// Syntax: urn:epc:id:sgtin:<gtin14>.<serialNumber>
    /// </summary>
    public static string GenerateSgtinUrn(string gtin, string serialNumber)
    {
        string canonicalGtin = ToGtin14(gtin);
        string sanitizedSerial = serialNumber.Trim();
        if (string.IsNullOrEmpty(sanitizedSerial))
        {
            throw new ArgumentException("Serial number cannot be empty.", nameof(serialNumber));
        }

        return $"urn:epc:id:sgtin:{canonicalGtin}.{sanitizedSerial}";
    }

    /// <summary>
    /// Parses an EPC SGTIN URN into its component GTIN-14 and Serial Number.
    /// </summary>
    public static bool TryParseSgtinUrn(string sgtinUrn, out string gtin, out string serialNumber)
    {
        gtin = string.Empty;
        serialNumber = string.Empty;

        if (string.IsNullOrWhiteSpace(sgtinUrn)) return false;

        var match = SgtinUrnRegex.Match(sgtinUrn.Trim());
        if (!match.Success) return false;

        gtin = match.Groups[1].Value;
        serialNumber = match.Groups[2].Value;
        return IsValidGtin(gtin);
    }
}

