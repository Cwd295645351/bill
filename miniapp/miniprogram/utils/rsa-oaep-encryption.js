/** 由 script/prune-npm.js 从 rsa-oaep-encryption dist/main.cjs 生成，勿手改 */
module.exports = (function () {
  var exports = {}
  var module = { exports: exports }
Object.defineProperty(exports, Symbol.toStringTag, { value: "Module" });
//#region src/lib/ByteStringBuffer.ts
/**
* A binary string backed byte buffer for efficient binary data manipulation.
*
* This class provides methods for reading and writing binary data using
* JavaScript strings as the underlying storage. Each character in the string
* represents one byte (0-255).
*
* @example
* ```ts
* import { ByteStringBuffer } from 'rsa-oaep-encryption';
*
* // Create a buffer and write some bytes
* const buffer = new ByteStringBuffer();
* buffer.putByte(0x48);  // 'H'
* buffer.putByte(0x69);  // 'i'
*
* // Read bytes back
* console.log(buffer.toHex());        // "4869"
* console.log(buffer.toArrayBuffer()); // ArrayBuffer with [0x48, 0x69]
*
* // Create from existing binary string
* const buffer2 = new ByteStringBuffer('\x00\x01\x02\x03');
* console.log(buffer2.length());      // 4
* console.log(buffer2.getByte());     // 0
* ```
*/
var ByteStringBuffer = class {
	constructedStringLength = 0;
	data = "";
	read = 0;
	/**
	* Creates a new ByteStringBuffer.
	*
	* @param b - Optional initial bytes as a binary encoded string
	*            (one byte per character, char codes 0-255).
	*/
	constructor(b) {
		if (typeof b === "string") this.data = b;
	}
	optimizeConstructedString(x) {
		this.constructedStringLength += x;
	}
	/**
	* Gets the number of bytes in this buffer.
	*
	* @return the number of bytes in this buffer.
	*/
	length() {
		return this.data.length - this.read;
	}
	/**
	* Puts a byte in this buffer.
	*
	* @param b the byte to put.
	*
	* @return this buffer.
	*/
	putByte(b) {
		return this.putBytes(String.fromCharCode(b));
	}
	/**
	* Puts bytes in this buffer.
	*
	* @param bytes the bytes (as a binary encoded string) to put.
	*
	* @return this buffer.
	*/
	putBytes(bytes) {
		this.data += bytes;
		this.optimizeConstructedString(bytes.length);
		return this;
	}
	/**
	* Puts a 32-bit integer in this buffer in big-endian order.
	*
	* @param i the 32-bit integer.
	*
	* @return this buffer.
	*/
	putInt32(i) {
		return this.putBytes(String.fromCharCode(i >> 24 & 255) + String.fromCharCode(i >> 16 & 255) + String.fromCharCode(i >> 8 & 255) + String.fromCharCode(i & 255));
	}
	/**
	* Gets a byte from this buffer and advances the read pointer by 1.
	*
	* @return the byte.
	*/
	getByte() {
		return this.data.charCodeAt(this.read++);
	}
	/**
	* Gets a uint32 from this buffer in big-endian order and advances the read
	* pointer by 4.
	*
	* @return the word.
	*/
	getInt32() {
		const rval = this.data.charCodeAt(this.read) << 24 ^ this.data.charCodeAt(this.read + 1) << 16 ^ this.data.charCodeAt(this.read + 2) << 8 ^ this.data.charCodeAt(this.read + 3);
		this.read += 4;
		return rval;
	}
	/**
	* Gets an n-bit integer from this buffer in big-endian order and advances the
	* read pointer by ceil(n/8).
	*
	* @param n the number of bits in the integer (8, 16, 24, or 32).
	*
	* @return the integer.
	*/
	getInt(n) {
		let rval = 0;
		do {
			rval = (rval << 8) + this.data.charCodeAt(this.read++);
			n -= 8;
		} while (n > 0);
		return rval;
	}
	/**
	* Reads bytes out as a binary encoded string and clears them from the
	* buffer. Note that the resulting string is binary encoded (in node.js this
	* encoding is referred to as `binary`, it is *not* `utf8`).
	*
	* @param count the number of bytes to read, undefined or null for all.
	*
	* @return a binary encoded string of bytes.
	*/
	getBytes(count) {
		let rval;
		if (count) {
			count = Math.min(this.length(), count);
			rval = this.data.slice(this.read, this.read + count);
			this.read += count;
		} else if (count === 0) rval = "";
		else {
			rval = this.data;
			this.clear();
		}
		return rval;
	}
	/**
	* Gets a binary encoded string of the bytes from this buffer without
	* modifying the read pointer.
	*
	* @param count the number of bytes to get, omit to get all.
	*
	* @return a string full of binary encoded characters.
	*/
	bytes(count) {
		return typeof count === "number" ? this.data.slice(this.read, this.read + count) : this.data.slice(this.read);
	}
	/**
	* Gets a byte at the given index without modifying the read pointer.
	*
	* @param i the byte index.
	*
	* @return the byte.
	*/
	at(i) {
		return this.data.charCodeAt(this.read + i);
	}
	/**
	* Compacts this buffer.
	*
	* @return this buffer.
	*/
	compact() {
		if (this.read > 0) {
			this.data = this.data.slice(this.read);
			this.read = 0;
		}
		return this;
	}
	/**
	* Clears this buffer.
	*
	* @return this buffer.
	*/
	clear() {
		this.data = "";
		this.read = 0;
		return this;
	}
	/**
	* Converts this buffer to a hexadecimal string.
	*
	* @return a hexadecimal string.
	*/
	toHex() {
		let rval = "";
		for (let i = this.read; i < this.data.length; ++i) {
			const b = this.data.charCodeAt(i);
			if (b < 16) rval += "0";
			rval += b.toString(16);
		}
		return rval;
	}
	/**
	* Converts this buffer to an ArrayBuffer.
	*
	* @return An ArrayBuffer.
	*/
	toArrayBuffer() {
		const len = this.length();
		const ab = new ArrayBuffer(len);
		const u8a = new Uint8Array(ab);
		for (let i = 0; i < len; i++) u8a[i] = this.data.charCodeAt(this.read + i);
		return ab;
	}
};
//#endregion
//#region src/lib/asn1.ts
/**
* Javascript implementation of Abstract Syntax Notation Number One.
*
* @author Dave Longley
*
* Copyright (c) 2010-2015 Digital Bazaar, Inc.
*
* An API for storing data using the Abstract Syntax Notation Number One
* format using DER (Distinguished Encoding Rules) encoding. This encoding is
* commonly used to store data for PKI, i.e. X.509 Certificates, and this
* implementation exists for that purpose.
*
* Abstract Syntax Notation Number One (ASN.1) is used to define the abstract
* syntax of information without restricting the way the information is encoded
* for transmission. It provides a standard that allows for open systems
* communication. ASN.1 defines the syntax of information data and a number of
* simple data types as well as a notation for describing them and specifying
* values for them.
*
* The RSA algorithm creates public and private keys that are often stored in
* X.509 or PKCS#X formats -- which use ASN.1 (encoded in DER format). This
* class provides the most basic functionality required to store and load DSA
* keys that are encoded according to ASN.1.
*
* The most common binary encodings for ASN.1 are BER (Basic Encoding Rules)
* and DER (Distinguished Encoding Rules). DER is just a subset of BER that
* has stricter requirements for how data must be encoded.
*
* Each ASN.1 structure has a tag (a byte identifying the ASN.1 structure type)
* and a byte array for the value of this ASN1 structure which may be data or a
* list of ASN.1 structures.
*
* Each ASN.1 structure using BER is (Tag-Length-Value):
*
* | byte 0 | bytes X | bytes Y |
* |--------|---------|----------
* |  tag   | length  |  value  |
*
* ASN.1 allows for tags to be of "High-tag-number form" which allows a tag to
* be two or more octets, but that is not supported by this class. A tag is
* only 1 byte. Bits 1-5 give the tag number (ie the data type within a
* particular 'class'), 6 indicates whether or not the ASN.1 value is
* constructed from other ASN.1 values, and bits 7 and 8 give the 'class'. If
* bits 7 and 8 are both zero, the class is UNIVERSAL. If only bit 7 is set,
* then the class is APPLICATION. If only bit 8 is set, then the class is
* CONTEXT_SPECIFIC. If both bits 7 and 8 are set, then the class is PRIVATE.
* The tag numbers for the data types for the class UNIVERSAL are listed below:
*
* UNIVERSAL 0 Reserved for use by the encoding rules
* UNIVERSAL 1 Boolean type
* UNIVERSAL 2 Integer type
* UNIVERSAL 3 Bitstring type
* UNIVERSAL 4 Octetstring type
* UNIVERSAL 5 Null type
* UNIVERSAL 6 Object identifier type
* UNIVERSAL 7 Object descriptor type
* UNIVERSAL 8 External type and Instance-of type
* UNIVERSAL 9 Real type
* UNIVERSAL 10 Enumerated type
* UNIVERSAL 11 Embedded-pdv type
* UNIVERSAL 12 UTF8String type
* UNIVERSAL 13 Relative object identifier type
* UNIVERSAL 14-15 Reserved for future editions
* UNIVERSAL 16 Sequence and Sequence-of types
* UNIVERSAL 17 Set and Set-of types
* UNIVERSAL 18-22, 25-30 Character string types
* UNIVERSAL 23-24 Time types
*
* The length of an ASN.1 structure is specified after the tag identifier.
* There is a definite form and an indefinite form. The indefinite form may
* be used if the encoding is constructed and not all immediately available.
* The indefinite form is encoded using a length byte with only the 8th bit
* set. The end of the constructed object is marked using end-of-contents
* octets (two zero bytes).
*
* The definite form looks like this:
*
* The length may take up 1 or more bytes, it depends on the length of the
* value of the ASN.1 structure. DER encoding requires that if the ASN.1
* structure has a value that has a length greater than 127, more than 1 byte
* will be used to store its length, otherwise just one byte will be used.
* This is strict.
*
* In the case that the length of the ASN.1 value is less than 127, 1 octet
* (byte) is used to store the "short form" length. The 8th bit has a value of
* 0 indicating the length is "short form" and not "long form" and bits 7-1
* give the length of the data. (The 8th bit is the left-most, most significant
* bit: also known as big endian or network format).
*
* In the case that the length of the ASN.1 value is greater than 127, 2 to
* 127 octets (bytes) are used to store the "long form" length. The first
* byte's 8th bit is set to 1 to indicate the length is "long form." Bits 7-1
* give the number of additional octets. All following octets are in base 256
* with the most significant digit first (typical big-endian binary unsigned
* integer storage). So, for instance, if the length of a value was 257, the
* first byte would be set to:
*
* 10000010 = 130 = 0x82.
*
* This indicates there are 2 octets (base 256) for the length. The second and
* third bytes (the octets just mentioned) would store the length in base 256:
*
* octet 2: 00000001 = 1 * 256^1 = 256
* octet 3: 00000001 = 1 * 256^0 = 1
* total = 257
*
* The algorithm for converting a js integer value of 257 to base-256 is:
*
* const value = 257;
* const bytes = [];
* bytes[0] = (value >>> 8) & 0xFF; // most significant byte first
* bytes[1] = value & 0xFF;        // least significant byte last
*
* On the ASN.1 UNIVERSAL Object Identifier (OID) type:
*
* An OID can be written like: "value1.value2.value3...valueN"
*
* The DER encoding rules:
*
* The first byte has the value 40 * value1 + value2.
* The following bytes, if any, encode the remaining values. Each value is
* encoded in base 128, most significant digit first (big endian), with as
* few digits as possible, and the most significant bit of each byte set
* to 1 except the last in each value's encoding. For example: Given the
* OID "1.2.840.113549", its DER encoding is (remember each byte except the
* last one in each encoding is OR'd with 0x80):
*
* byte 1: 40 * 1 + 2 = 42 = 0x2A.
* bytes 2-3: 128 * 6 + 72 = 840 = 6 72 = 6 72 = 0x0648 = 0x8648
* bytes 4-6: 16384 * 6 + 128 * 119 + 13 = 6 119 13 = 0x06770D = 0x86F70D
*
* The final value is: 0x2A864886F70D.
* The full OID (including ASN.1 tag and length of 6 bytes) is:
* 0x06062A864886F70D
*/
/**
* ASN.1 classes.
*/
const Class = {
	UNIVERSAL: 0,
	APPLICATION: 64,
	CONTEXT_SPECIFIC: 128,
	PRIVATE: 192
};
/**
* ASN.1 types. Not all types are supported by this implementation, only
* those necessary to implement a simple PKI are implemented.
*/
const Type = {
	NONE: 0,
	BOOLEAN: 1,
	INTEGER: 2,
	BITSTRING: 3,
	OCTETSTRING: 4,
	NULL: 5,
	OID: 6,
	ODESC: 7,
	EXTERNAL: 8,
	REAL: 9,
	ENUMERATED: 10,
	EMBEDDED: 11,
	UTF8: 12,
	ROID: 13,
	SEQUENCE: 16,
	SET: 17,
	PRINTABLESTRING: 19,
	IA5STRING: 22,
	UTCTIME: 23,
	GENERALIZEDTIME: 24,
	BMPSTRING: 30
};
const RSAPublicKeyValidator = {
	tagClass: Class.UNIVERSAL,
	type: Type.SEQUENCE,
	constructed: true,
	value: [{
		tagClass: Class.UNIVERSAL,
		type: Type.INTEGER,
		constructed: false
	}, {
		tagClass: Class.UNIVERSAL,
		type: Type.INTEGER,
		constructed: false
	}]
};
const PublicKeyValidator = {
	tagClass: Class.UNIVERSAL,
	type: Type.SEQUENCE,
	constructed: true,
	value: [{
		tagClass: Class.UNIVERSAL,
		type: Type.SEQUENCE,
		constructed: true,
		value: [{
			tagClass: Class.UNIVERSAL,
			type: Type.NULL,
			constructed: false
		}, {
			tagClass: Class.UNIVERSAL,
			type: Type.OID,
			constructed: false
		}]
	}, {
		tagClass: Class.UNIVERSAL,
		type: Type.BITSTRING,
		constructed: false,
		value: [{
			tagClass: Class.UNIVERSAL,
			type: Type.SEQUENCE,
			constructed: true
		}]
	}]
};
/**
* Deconstructing a public key from an ASN.1 object.
* @param obj the ASN.1 object to deconstruct.
* @returns publicKeyOid and rsaPublicKey or null when the object is invalid.
*/
function deconstructPublicKey(obj) {
	if (validate(obj, PublicKeyValidator) && PublicKeyValidator.value.every((x, i) => {
		return validate(obj.value[i], x);
	})) return {
		publicKeyOid: obj.value[0].value[0].value,
		rsaPublicKey: obj.value[1].value[0]
	};
	return null;
}
/**
* Deconstructing a RSA public key from an ASN.1 object.
* @param obj the ASN.1 object to deconstruct.
* @returns publicKeyModulus and publicKeyExponent or null when the object is invalid.
*/
function deconstructRSAPublicKey(obj) {
	if (validate(obj, RSAPublicKeyValidator) && RSAPublicKeyValidator.value.every((x, i) => {
		return validate(obj.value[i], x);
	})) return {
		publicKeyModulus: obj.value[0].value,
		publicKeyExponent: obj.value[1].value
	};
	return null;
}
/**
* Validates that the given ASN.1 object is at least a super set of the
* given ASN.1 structure. Only tag classes and types are checked. An
* optional map may also be provided to capture ASN.1 values while the
* structure is checked.
*
* To capture an ASN.1 value, set an object in the validator's 'capture'
* parameter to the key to use in the capture map. To capture the full
* ASN.1 object, specify 'captureAsn1'. To capture BIT STRING bytes, including
* the leading unused bits counter byte, specify 'captureBitStringContents'.
* To capture BIT STRING bytes, without the leading unused bits counter byte,
* specify 'captureBitStringValue'.
*
* Objects in the validator may set a field 'optional' to true to indicate
* that it isn't necessary to pass validation.
*
* @param obj the ASN.1 object to validate.
* @param v the ASN.1 structure validator.
*
* @return true on success, false on failure.
*/
function validate(obj, v) {
	return obj.tagClass === v.tagClass && obj.type === v.type && obj.constructed === v.constructed && (!v.value || obj.value.length === v.value.length);
}
/**
* Parses an asn1 object from a byte buffer in DER format.
*
* @param bytes the byte buffer to parse from.
* @param [strict] true to be strict when checking value lengths, false to
*          allow truncated values (default: true).
* @param [options] object with options or boolean strict flag
*          [strict] true to be strict when checking value lengths, false to
*            allow truncated values (default: true).
*          [decodeBitStrings] true to attempt to decode the content of
*            BIT STRINGs (not OCTET STRINGs) using strict mode. Note that
*            without schema support to understand the data context this can
*            erroneously decode values that happen to be valid ASN.1. This
*            flag will be deprecated or removed as soon as schema support is
*            available. (default: true)
*
* @throws Will throw an error for various malformed input conditions.
*
* @return the parsed asn1 object.
*/
function fromDer(bytes) {
	return _fromDer(new ByteStringBuffer(bytes), 0, {
		strict: true,
		decodeBitStrings: true
	});
}
/**
* Converts a DER-encoded byte buffer to an OID dot-separated string. The
* byte buffer should contain only the DER-encoded value, not any tag or
* length bytes.
*
* @param bytes the byte buffer.
*
* @return the OID dot-separated string.
*/
function derToOid(bytes) {
	const buffer = new ByteStringBuffer(bytes);
	let b = buffer.getByte();
	let oid = Math.floor(b / 40) + "." + b % 40;
	let value = 0;
	while (buffer.length() > 0) {
		b = buffer.getByte();
		value = value << 7;
		if (b & 128) value += b & 127;
		else {
			oid += "." + (value + b);
			value = 0;
		}
	}
	return oid;
}
/**
* Gets the length of a BER-encoded ASN.1 value.
*
* In case the length is not specified, undefined is returned.
*
* @param bytes the byte buffer to parse from.
*
* @return the length of the BER-encoded ASN.1 value or undefined.
*/
function _getValueLength(bytes) {
	const b2 = bytes.getByte();
	let length;
	if (!(b2 & 128)) length = b2;
	else {
		const longFormBytes = b2 & 127;
		length = bytes.getInt(longFormBytes << 3);
	}
	return length;
}
/**
* Internal function to parse an asn1 object from a byte buffer in DER format.
*
* @param bytes the byte buffer to parse from.
* @param depth the current parsing depth.
* @param options object with same options as fromDer().
*
* @return the parsed asn1 object.
*/
function _fromDer(bytes, depth, options) {
	const b1 = bytes.getByte();
	const tagClass = b1 & 192;
	const type = b1 & 31;
	let start;
	let length = _getValueLength(bytes);
	let value;
	let bitStringContents;
	const constructed = (b1 & 32) === 32;
	if (constructed) {
		value = [];
		while (length > 0) {
			start = bytes.length();
			value.push(_fromDer(bytes, depth + 1, options));
			length -= start - bytes.length();
		}
	}
	if (value === void 0 && tagClass === Class.UNIVERSAL && type === Type.BITSTRING) bitStringContents = bytes.bytes(length);
	if (value === void 0 && options.decodeBitStrings && tagClass === Class.UNIVERSAL && type === Type.BITSTRING && length > 1) {
		if (bytes.getByte() === 0) {
			start = bytes.length();
			const composed = _fromDer(bytes, depth + 1, {
				strict: true,
				decodeBitStrings: true
			});
			if (start - bytes.length() + 1 === length) value = [composed];
		}
	}
	if (value === void 0) value = bytes.getBytes(length);
	return create(tagClass, type, constructed, value, bitStringContents);
}
/**
* Creates a new asn1 object.
*
* @param tagClass the tag class for the object.
* @param type the data type (tag number) for the object.
* @param constructed true if the asn1 object is in constructed form.
* @param value the value for the object, if it is not constructed.
* @param [options] the options to use:
*          [bitStringContents] the plain BIT STRING content including padding
*            byte.
*
* @return the asn1 object.
*/
function create(tagClass, type, constructed, value, bitStringContents) {
	if (Array.isArray(value)) value = value.filter((x) => x != null);
	const obj = {
		constructed,
		tagClass,
		type,
		value
	};
	if (bitStringContents) obj.bitStringContents = bitStringContents;
	return obj;
}
//#endregion
//#region src/lib/jsbn.ts
const dbits = 28;
const BI_FP = 52;
var BigInteger = class {
	s = 0;
	t = 0;
	data = [];
	DB = dbits;
	DM = (1 << dbits) - 1;
	DV = 1 << dbits;
	FV = Math.pow(2, BI_FP);
	F1 = BI_FP - dbits;
	F2 = 2 * dbits - BI_FP;
	constructor(a) {
		if (a != null) this.fromString(a);
	}
	am(i, x, w, j, c, n) {
		const xl = x & 16383, xh = x >> 14;
		while (--n >= 0) {
			let l = this.data[i] & 16383;
			const h = this.data[i++] >> 14;
			const m = xh * l + h * xl;
			l = xl * l + ((m & 16383) << 14) + w.data[j] + c;
			c = (l >> 28) + (m >> 14) + xh * h;
			w.data[j++] = l & 268435455;
		}
		return c;
	}
	bitLength() {
		return this.DB * (this.t - 1) + nbits(this.data[this.t - 1] ^ this.s & this.DM);
	}
	dlShiftTo(n, r) {
		let i = this.t - 1;
		for (; i >= 0; --i) r.data[i + n] = this.data[i];
		for (i = n - 1; i >= 0; --i) r.data[i] = 0;
		r.t = this.t + n;
		r.s = this.s;
	}
	drShiftTo(n, r) {
		for (let i = n; i < this.t; ++i) r.data[i - n] = this.data[i];
		r.t = Math.max(this.t - n, 0);
		r.s = this.s;
	}
	lShiftTo(n, r) {
		const bs = n % this.DB;
		const cbs = this.DB - bs;
		const bm = (1 << cbs) - 1;
		const ds = Math.floor(n / this.DB);
		let c = this.s << bs & this.DM;
		let i = this.t - 1;
		for (; i >= 0; --i) {
			r.data[i + ds + 1] = this.data[i] >> cbs | c;
			c = (this.data[i] & bm) << bs;
		}
		r.data[ds] = c;
		r.t = this.t + ds + 1;
		r.s = this.s;
		r.clamp();
	}
	rShiftTo(n, r) {
		r.s = this.s;
		const ds = Math.floor(n / this.DB);
		const bs = n % this.DB;
		const cbs = this.DB - bs;
		const bm = (1 << bs) - 1;
		r.data[0] = this.data[ds] >> bs;
		for (let i = ds + 1; i < this.t; ++i) {
			r.data[i - ds - 1] |= (this.data[i] & bm) << cbs;
			r.data[i - ds] = this.data[i] >> bs;
		}
		if (bs > 0) r.data[this.t - ds - 1] |= (this.s & bm) << cbs;
		r.t = this.t - ds;
		r.clamp();
	}
	subTo(a, r) {
		let i = 0;
		let c = 0;
		const m = Math.min(a.t, this.t);
		while (i < m) {
			c += this.data[i] - a.data[i];
			r.data[i++] = c & this.DM;
			c >>= this.DB;
		}
		c -= a.s;
		while (i < this.t) {
			c += this.data[i];
			r.data[i++] = c & this.DM;
			c >>= this.DB;
		}
		r.t = i;
		r.clamp();
	}
	multiplyTo(a, r) {
		const x = this.abs(), y = a.abs();
		let i = x.t;
		r.t = i + y.t;
		while (--i >= 0) r.data[i] = 0;
		for (i = 0; i < y.t; ++i) r.data[i + x.t] = x.am(0, y.data[i], r, i, 0, x.t);
		r.s = 0;
		r.clamp();
	}
	squareTo(r) {
		const x = this.abs();
		let i = r.t = 2 * x.t;
		while (--i >= 0) r.data[i] = 0;
		for (i = 0; i < x.t - 1; ++i) {
			const c = x.am(i, x.data[i], r, 2 * i, 0, 1);
			if ((r.data[i + x.t] += x.am(i + 1, 2 * x.data[i], r, 2 * i + 1, c, x.t - i - 1)) >= x.DV) {
				r.data[i + x.t] -= x.DV;
				r.data[i + x.t + 1] = 1;
			}
		}
		if (r.t > 0) r.data[r.t - 1] += x.am(i, x.data[i], r, 2 * i, 0, 1);
		r.s = 0;
		r.clamp();
	}
	divRemTo(m, r) {
		const pm = m.abs();
		const pt = this.abs();
		const y = nbi();
		const nsh = this.DB - nbits(pm.data[pm.t - 1]);
		pm.lShiftTo(nsh, y);
		pt.lShiftTo(nsh, r);
		const ys = y.t;
		const yt = y.data[ys - 1] * (1 << this.F1) + (y.data[ys - 2] >> this.F2);
		const d1 = this.FV / yt, d2 = (1 << this.F1) / yt, e = 1 << this.F2;
		let i = r.t;
		let j = i - ys;
		const t = nbi();
		y.dlShiftTo(j, t);
		BigIntegerONE.dlShiftTo(ys, t);
		t.subTo(y, y);
		while (--j >= 0) {
			--i;
			const qd = Math.floor(r.data[i] * d1 + (r.data[i - 1] + e) * d2);
			r.data[i] += y.am(0, qd, r, j, 0, ys);
		}
		r.t = ys;
		r.clamp();
		r.rShiftTo(nsh, r);
	}
	invDigit() {
		const x = this.data[0];
		let y = x & 3;
		y = y * (2 - (x & 15) * y) & 15;
		y = y * (2 - (x & 255) * y) & 255;
		y = y * (2 - ((x & 65535) * y & 65535)) & 65535;
		y = y * (2 - x * y % this.DV) % this.DV;
		return -y;
	}
	copyTo(r) {
		for (let i = this.t - 1; i >= 0; --i) r.data[i] = this.data[i];
		r.t = this.t;
		r.s = this.s;
	}
	fromInt(x) {
		this.t = 1;
		this.s = 0;
		this.data[0] = x;
	}
	fromString(s) {
		const k = 4;
		this.t = 0;
		this.s = 0;
		let i = s.length;
		let sh = 0;
		while (--i >= 0) {
			const x = intAt(s, i);
			if (sh === 0) this.data[this.t++] = x;
			else this.data[this.t - 1] |= x << sh;
			sh += k;
			if (sh >= this.DB) sh -= this.DB;
		}
		this.clamp();
	}
	clamp() {
		const c = this.s & this.DM;
		while (this.t > 0 && this.data[this.t - 1] === c) --this.t;
	}
	toString() {
		const k = 4;
		const km = (1 << k) - 1;
		let d, m = false, r = "", i = this.t;
		let p = this.DB - i * this.DB % k;
		if (i-- > 0) while (i >= 0) {
			d = this.data[i] >> (p -= k) & km;
			if (p <= 0) {
				p += this.DB;
				--i;
			}
			if (d > 0) m = true;
			if (m) r += int2char(d);
		}
		return r;
	}
	abs() {
		return this;
	}
	modPow(e, m) {
		let i;
		let r = nbv(1);
		const k = 1;
		const z = new Montgomery(m);
		const g = [];
		let n;
		const k1 = k - 1, km = (1 << k) - 1;
		g[1] = z.convert(this);
		let j = e.t - 1, w, is1 = true, r2 = nbi(), t;
		i = nbits(e.data[j]) - 1;
		while (j >= 0) {
			w = e.data[j] >> i - k1 & km;
			n = k;
			if ((i -= n) < 0) {
				i += this.DB;
				--j;
			}
			if (is1) {
				g[w].copyTo(r);
				is1 = false;
			} else {
				z.sqrTo(r, r2);
				z.mulTo(r2, g[w], r);
			}
			while (j >= 0 && (e.data[j] & 1 << i) === 0) {
				z.sqrTo(r, r2);
				t = r;
				r = r2;
				r2 = t;
				i--;
			}
		}
		return z.revert(r);
	}
};
const BigIntegerONE = /* @__PURE__ */ nbv(1);
function nbi() {
	return new BigInteger();
}
function nbv(i) {
	const r = nbi();
	r.fromInt(i);
	return r;
}
const BI_RM = "0123456789abcdefghijklmnopqrstuvwxyz";
const BI_RC = [];
let vv;
let rr = "0".charCodeAt(0);
for (vv = 0; vv <= 9; ++vv) BI_RC[rr++] = vv;
rr = "a".charCodeAt(0);
for (vv = 10; vv < 36; ++vv) BI_RC[rr++] = vv;
function int2char(n) {
	return BI_RM.charAt(n);
}
function intAt(s, i) {
	return BI_RC[s.charCodeAt(i)];
}
function nbits(x) {
	let r = 1, t;
	if ((t = x >>> 16) != 0) {
		x = t;
		r += 16;
	}
	if ((t = x >> 2) != 0) {
		x = t;
		r += 2;
	}
	if (x >> 1 != 0) r += 1;
	return r;
}
var Montgomery = class {
	m;
	mp;
	mpl;
	mph;
	um;
	mt2;
	constructor(m) {
		this.m = m;
		this.mp = m.invDigit();
		this.mpl = this.mp & 32767;
		this.mph = this.mp >> 15;
		this.um = (1 << m.DB - 15) - 1;
		this.mt2 = 2 * m.t;
	}
	convert(x) {
		const r = nbi();
		x.abs().dlShiftTo(this.m.t, r);
		r.divRemTo(this.m, r);
		return r;
	}
	revert(x) {
		const r = nbi();
		x.copyTo(r);
		this.reduce(r);
		return r;
	}
	reduce(x) {
		while (x.t <= this.mt2) x.data[x.t++] = 0;
		for (let i = 0; i < this.m.t; ++i) {
			let j = x.data[i] & 32767;
			const u0 = j * this.mpl + ((j * this.mph + (x.data[i] >> 15) * this.mpl & this.um) << 15) & x.DM;
			j = i + this.m.t;
			x.data[j] += this.m.am(0, u0, x, i, 0, this.m.t);
		}
		x.clamp();
		x.drShiftTo(this.m.t, x);
	}
	sqrTo(x, r) {
		x.squareTo(r);
		this.reduce(r);
	}
	mulTo(x, y, r) {
		x.multiplyTo(y, r);
		this.reduce(r);
	}
};
//#endregion
//#region src/lib/bigint.ts
var NativeBigInteger = class NativeBigInteger {
	constructor(value) {
		this.value = value;
	}
	bitLength() {
		if (this.value === BigInt(0)) return 0;
		return this.value.toString(2).length;
	}
	modPow(e, m) {
		const exp = e.value;
		const mod = m.value;
		return new NativeBigInteger(modPowBigInt(this.value, exp, mod));
	}
	toString() {
		if (this.value === BigInt(0)) return "";
		return this.value.toString(16);
	}
};
/** Binary square-and-multiply modular exponentiation. */
function modPowBigInt(base, exp, mod) {
	if (mod === BigInt(1)) return BigInt(0);
	let result = BigInt(1);
	base = base % mod;
	while (exp > BigInt(0)) {
		if (exp & BigInt(1)) result = result * base % mod;
		exp >>= BigInt(1);
		base = base * base % mod;
	}
	return result;
}
const useNativeBigInt = typeof BigInt === "function";
/**
* Create an IBigInteger from a hex string.
* Uses native BigInt when available, falls back to jsbn BigInteger otherwise.
*
* @param hex - Hexadecimal string (no 0x prefix).
* @returns An IBigInteger instance.
*
* @example
* ```ts
* const n = createBigInteger('deadbeef');
* n.bitLength(); // 32
* n.toString();  // 'deadbeef'
* ```
*/
function createBigInteger(hex) {
	if (useNativeBigInt) return new NativeBigInteger(hex.length > 0 ? BigInt(`0x${hex}`) : BigInt(0));
	return new BigInteger(hex);
}
//#endregion
//#region src/lib/util.ts
/**
* Utility functions for web applications.
*
* @author Dave Longley
*
* Copyright (c) 2010-2018 Digital Bazaar, Inc.
*/
/**
* Performs a per byte XOR between two byte strings and returns the result as a
* string of bytes.
*
* @param s1 first string of bytes.
* @param s2 second string of bytes.
* @param n the number of bytes to XOR.
*
* @return the XOR'd result.
*/
function xorBytes(s1, s2, n) {
	let s3 = "";
	let b;
	let t = "";
	let i = 0;
	let c = 0;
	for (; n > 0; --n, ++i) {
		b = s1.charCodeAt(i) ^ s2.charCodeAt(i);
		if (c >= 10) {
			s3 += t;
			t = "";
			c = 0;
		}
		t += String.fromCharCode(b);
		++c;
	}
	s3 += t;
	return s3;
}
const Base64Idx = [
	62,
	-1,
	-1,
	-1,
	63,
	52,
	53,
	54,
	55,
	56,
	57,
	58,
	59,
	60,
	61,
	-1,
	-1,
	-1,
	64,
	-1,
	-1,
	-1,
	0,
	1,
	2,
	3,
	4,
	5,
	6,
	7,
	8,
	9,
	10,
	11,
	12,
	13,
	14,
	15,
	16,
	17,
	18,
	19,
	20,
	21,
	22,
	23,
	24,
	25,
	-1,
	-1,
	-1,
	-1,
	-1,
	-1,
	26,
	27,
	28,
	29,
	30,
	31,
	32,
	33,
	34,
	35,
	36,
	37,
	38,
	39,
	40,
	41,
	42,
	43,
	44,
	45,
	46,
	47,
	48,
	49,
	50,
	51
];
/**
* Base64 decodes a string into a 'binary' encoded string of bytes.
*
* @param input the base64-encoded input.
*
* @return the binary encoded string.
*/
function decode64(input) {
	input = input.replace(/[^A-Za-z0-9+/=]/g, "");
	let output = "";
	let enc1;
	let enc2;
	let enc3;
	let enc4;
	let i = 0;
	while (i < input.length) {
		enc1 = Base64Idx[input.charCodeAt(i++) - 43];
		enc2 = Base64Idx[input.charCodeAt(i++) - 43];
		enc3 = Base64Idx[input.charCodeAt(i++) - 43];
		enc4 = Base64Idx[input.charCodeAt(i++) - 43];
		output += String.fromCharCode(enc1 << 2 | enc2 >> 4);
		if (enc3 !== 64) {
			output += String.fromCharCode((enc2 & 15) << 4 | enc3 >> 2);
			if (enc4 !== 64) output += String.fromCharCode((enc3 & 3) << 6 | enc4);
		}
	}
	return output;
}
//#endregion
//#region src/lib/pem.ts
/**
* Javascript implementation of basic PEM (Privacy Enhanced Mail) algorithms.
*
* See: RFC 1421.
*
* @author Dave Longley
*
* Copyright (c) 2013-2014 Digital Bazaar, Inc.
*
* A Forge PEM object has the following fields:
*
* type: identifies the type of message (eg: "RSA PRIVATE KEY").
*
* procType: identifies the type of processing performed on the message,
*   it has two subfields: version and type, eg: 4,ENCRYPTED.
*
* contentDomain: identifies the type of content in the message, typically
*   only uses the value: "RFC822".
*
* dekInfo: identifies the message encryption algorithm and mode and includes
*   any parameters for the algorithm, it has two subfields: algorithm and
*   parameters, eg: DES-CBC,F8143EDE5960C597.
*
* headers: contains all other PEM encapsulated headers -- where order is
*   significant (for pairing data like recipient ID + key info).
*
* body: the binary-encoded body.
*/
/**
* Decodes (deserializes) all PEM messages found in the given string.
*
* @param pem the PEM-formatted string to decode.
*
* @return the PEM message objects in an array.
*/
function pemDecode(pem) {
	const match = /\s*-----BEGIN ([A-Z0-9- ]+)-----\r?\n?([\x21-\x7e\s]+?(?:\r?\n\r?\n))?([:A-Za-z0-9+/=\s]+?)-----END \1-----/g.exec(pem);
	if (!match) throw new Error("Invalid PEM formatted message.");
	return decode64(match[3]);
}
//#endregion
//#region src/lib/aes.ts
/**
* Advanced Encryption Standard (AES) implementation.
*
* This implementation is based on the public domain library 'jscrypto' which
* was written by:
*
* Emily Stark (estark@stanford.edu)
* Mike Hamburg (mhamburg@stanford.edu)
* Dan Boneh (dabo@cs.stanford.edu)
*
* Parts of this code are based on the OpenSSL implementation of AES:
* http://www.openssl.org
*
* @author Dave Longley
*
* Copyright (c) 2010-2014 Digital Bazaar, Inc.
*/
/**
* Expands a key. Typically only used for testing.
*
* @param key the symmetric key to expand, as an array of 32-bit words.
*
* @return the expanded key.
*/
function expandKey(key) {
	if (!init) initialize();
	return _expandKey(key);
}
/** AES implementation **/
let init = false;
const Nb = 4;
let sbox;
let isbox;
let rcon;
let mix;
let imix;
/**
* Performs initialization, ie: precomputes tables to optimize for speed.
*
* One way to understand how AES works is to imagine that 'addition' and
* 'multiplication' are interfaces that require certain mathematical
* properties to hold true (ie: they are associative) but they might have
* different implementations and produce different kinds of results ...
* provided that their mathematical properties remain true. AES defines
* its own methods of addition and multiplication but keeps some important
* properties the same, ie: associativity and distributivity. The
* explanation below tries to shed some light on how AES defines addition
* and multiplication of bytes and 32-bit words in order to perform its
* encryption and decryption algorithms.
*
* The basics:
*
* The AES algorithm views bytes as binary representations of polynomials
* that have either 1 or 0 as the coefficients. It defines the addition
* or subtraction of two bytes as the XOR operation. It also defines the
* multiplication of two bytes as a finite field referred to as GF(2^8)
* (Note: 'GF' means "Galois Field" which is a field that contains a finite
* number of elements so GF(2^8) has 256 elements).
*
* This means that any two bytes can be represented as binary polynomials;
* when they multiplied together and modularly reduced by an irreducible
* polynomial of the 8th degree, the results are the field GF(2^8). The
* specific irreducible polynomial that AES uses in hexadecimal is 0x11b.
* This multiplication is associative with 0x01 as the identity:
*
* (b * 0x01 = GF(b, 0x01) = b).
*
* The operation GF(b, 0x02) can be performed at the byte level by left
* shifting b once and then XOR'ing it (to perform the modular reduction)
* with 0x11b if b is >= 128. Repeated application of the multiplication
* of 0x02 can be used to implement the multiplication of any two bytes.
*
* For instance, multiplying 0x57 and 0x13, denoted as GF(0x57, 0x13), can
* be performed by factoring 0x13 into 0x01, 0x02, and 0x10. Then these
* factors can each be multiplied by 0x57 and then added together. To do
* the multiplication, values for 0x57 multiplied by each of these 3 factors
* can be precomputed and stored in a table. To add them, the values from
* the table are XOR'd together.
*
* AES also defines addition and multiplication of words, that is 4-byte
* numbers represented as polynomials of 3 degrees where the coefficients
* are the values of the bytes.
*
* The word [a0, a1, a2, a3] is a polynomial a3x^3 + a2x^2 + a1x + a0.
*
* Addition is performed by XOR'ing like powers of x. Multiplication
* is performed in two steps, the first is an algebriac expansion as
* you would do normally (where addition is XOR). But the result is
* a polynomial larger than 3 degrees and thus it cannot fit in a word. So
* next the result is modularly reduced by an AES-specific polynomial of
* degree 4 which will always produce a polynomial of less than 4 degrees
* such that it will fit in a word. In AES, this polynomial is x^4 + 1.
*
* The modular product of two polynomials 'a' and 'b' is thus:
*
* d(x) = d3x^3 + d2x^2 + d1x + d0
* with
* d0 = GF(a0, b0) ^ GF(a3, b1) ^ GF(a2, b2) ^ GF(a1, b3)
* d1 = GF(a1, b0) ^ GF(a0, b1) ^ GF(a3, b2) ^ GF(a2, b3)
* d2 = GF(a2, b0) ^ GF(a1, b1) ^ GF(a0, b2) ^ GF(a3, b3)
* d3 = GF(a3, b0) ^ GF(a2, b1) ^ GF(a1, b2) ^ GF(a0, b3)
*
* As a matrix:
*
* [d0] = [a0 a3 a2 a1][b0]
* [d1]   [a1 a0 a3 a2][b1]
* [d2]   [a2 a1 a0 a3][b2]
* [d3]   [a3 a2 a1 a0][b3]
*
* Special polynomials defined by AES (0x02 == {02}):
* a(x)    = {03}x^3 + {01}x^2 + {01}x + {02}
* a^-1(x) = {0b}x^3 + {0d}x^2 + {09}x + {0e}.
*
* These polynomials are used in the MixColumns() and InverseMixColumns()
* operations, respectively, to cause each element in the state to affect
* the output (referred to as diffusing).
*
* RotWord() uses: a0 = a1 = a2 = {00} and a3 = {01}, which is the
* polynomial x3.
*
* The ShiftRows() method modifies the last 3 rows in the state (where
* the state is 4 words with 4 bytes per word) by shifting bytes cyclically.
* The 1st byte in the second row is moved to the end of the row. The 1st
* and 2nd bytes in the third row are moved to the end of the row. The 1st,
* 2nd, and 3rd bytes are moved in the fourth row.
*
* More details on how AES arithmetic works:
*
* In the polynomial representation of binary numbers, XOR performs addition
* and subtraction and multiplication in GF(2^8) denoted as GF(a, b)
* corresponds with the multiplication of polynomials modulo an irreducible
* polynomial of degree 8. In other words, for AES, GF(a, b) will multiply
* polynomial 'a' with polynomial 'b' and then do a modular reduction by
* an AES-specific irreducible polynomial of degree 8.
*
* A polynomial is irreducible if its only divisors are one and itself. For
* the AES algorithm, this irreducible polynomial is:
*
* m(x) = x^8 + x^4 + x^3 + x + 1,
*
* or {01}{1b} in hexadecimal notation, where each coefficient is a bit:
* 100011011 = 283 = 0x11b.
*
* For example, GF(0x57, 0x83) = 0xc1 because
*
* 0x57 = 87  = 01010111 = x^6 + x^4 + x^2 + x + 1
* 0x85 = 131 = 10000101 = x^7 + x + 1
*
* (x^6 + x^4 + x^2 + x + 1) * (x^7 + x + 1)
* =  x^13 + x^11 + x^9 + x^8 + x^7 +
*    x^7 + x^5 + x^3 + x^2 + x +
*    x^6 + x^4 + x^2 + x + 1
* =  x^13 + x^11 + x^9 + x^8 + x^6 + x^5 + x^4 + x^3 + 1 = y
*    y modulo (x^8 + x^4 + x^3 + x + 1)
* =  x^7 + x^6 + 1.
*
* The modular reduction by m(x) guarantees the result will be a binary
* polynomial of less than degree 8, so that it can fit in a byte.
*
* The operation to multiply a binary polynomial b with x (the polynomial
* x in binary representation is 00000010) is:
*
* b_7x^8 + b_6x^7 + b_5x^6 + b_4x^5 + b_3x^4 + b_2x^3 + b_1x^2 + b_0x^1
*
* To get GF(b, x) we must reduce that by m(x). If b_7 is 0 (that is the
* most significant bit is 0 in b) then the result is already reduced. If
* it is 1, then we can reduce it by subtracting m(x) via an XOR.
*
* It follows that multiplication by x (00000010 or 0x02) can be implemented
* by performing a left shift followed by a conditional bitwise XOR with
* 0x1b. This operation on bytes is denoted by xtime(). Multiplication by
* higher powers of x can be implemented by repeated application of xtime().
*
* By adding intermediate results, multiplication by any constant can be
* implemented. For instance:
*
* GF(0x57, 0x13) = 0xfe because:
*
* xtime(b) = (b & 128) ? (b << 1 ^ 0x11b) : (b << 1)
*
* Note: We XOR with 0x11b instead of 0x1b because in javascript our
* datatype for b can be larger than 1 byte, so a left shift will not
* automatically eliminate bits that overflow a byte ... by XOR'ing the
* overflow bit with 1 (the extra one from 0x11b) we zero it out.
*
* GF(0x57, 0x02) = xtime(0x57) = 0xae
* GF(0x57, 0x04) = xtime(0xae) = 0x47
* GF(0x57, 0x08) = xtime(0x47) = 0x8e
* GF(0x57, 0x10) = xtime(0x8e) = 0x07
*
* GF(0x57, 0x13) = GF(0x57, (0x01 ^ 0x02 ^ 0x10))
*
* And by the distributive property (since XOR is addition and GF() is
* multiplication):
*
* = GF(0x57, 0x01) ^ GF(0x57, 0x02) ^ GF(0x57, 0x10)
* = 0x57 ^ 0xae ^ 0x07
* = 0xfe.
*/
function initialize() {
	init = true;
	rcon = [
		0,
		1,
		2,
		4,
		8,
		16,
		32,
		64,
		128,
		27,
		54
	];
	const xtime = new Array(256);
	for (let i = 0; i < 128; ++i) {
		xtime[i] = i << 1;
		xtime[i + 128] = i + 128 << 1 ^ 283;
	}
	sbox = new Array(256);
	isbox = new Array(256);
	mix = new Array(4);
	imix = new Array(4);
	for (let i = 0; i < 4; ++i) {
		mix[i] = new Array(256);
		imix[i] = new Array(256);
	}
	let e = 0;
	let ei = 0;
	let e2;
	let e4;
	let e8;
	let sx;
	let sx2;
	let me;
	let ime;
	for (let i = 0; i < 256; ++i) {
		sx = ei ^ ei << 1 ^ ei << 2 ^ ei << 3 ^ ei << 4;
		sx = sx >> 8 ^ sx & 255 ^ 99;
		sbox[e] = sx;
		isbox[sx] = e;
		sx2 = xtime[sx];
		e2 = xtime[e];
		e4 = xtime[e2];
		e8 = xtime[e4];
		me = sx2 << 24 ^ sx << 16 ^ sx << 8 ^ (sx ^ sx2);
		ime = (e2 ^ e4 ^ e8) << 24 ^ (e ^ e8) << 16 ^ (e ^ e4 ^ e8) << 8 ^ (e ^ e2 ^ e8);
		for (let n = 0; n < 4; ++n) {
			mix[n][e] = me;
			imix[n][sx] = ime;
			me = me << 24 | me >>> 8;
			ime = ime << 24 | ime >>> 8;
		}
		if (e === 0) e = ei = 1;
		else {
			e = e2 ^ xtime[xtime[xtime[e2 ^ e8]]];
			ei ^= xtime[xtime[ei]];
		}
	}
}
/**
* Generates a key schedule using the AES key expansion algorithm.
*
* The AES algorithm takes the Cipher Key, K, and performs a Key Expansion
* routine to generate a key schedule. The Key Expansion generates a total
* of Nb*(Nr + 1) words: the algorithm requires an initial set of Nb words,
* and each of the Nr rounds requires Nb words of key data. The resulting
* key schedule consists of a linear array of 4-byte words, denoted [wi ],
* with i in the range 0 <= i < Nb(Nr + 1).
*
* KeyExpansion(byte key[4*Nk], word w[Nb*(Nr+1)], Nk)
* AES-128 (Nb=4, Nk=4, Nr=10)
* AES-192 (Nb=4, Nk=6, Nr=12)
* AES-256 (Nb=4, Nk=8, Nr=14)
* Note: Nr=Nk+6.
*
* Nb is the number of columns (32-bit words) comprising the State (or
* number of bytes in a block). For AES, Nb=4.
*
* @param key the key to schedule (as an array of 32-bit words).
*
* @return the generated key schedule.
*/
function _expandKey(key) {
	const w = key.slice(0);
	let temp;
	let iNk = 1;
	const Nk = w.length;
	const end = Nb * (Nk + 6 + 1);
	for (let i = Nk; i < end; ++i) {
		temp = w[i - 1];
		temp = sbox[temp >>> 16 & 255] << 24 ^ sbox[temp >>> 8 & 255] << 16 ^ sbox[temp & 255] << 8 ^ sbox[temp >>> 24] ^ rcon[iNk] << 24;
		iNk++;
		w[i] = w[i - Nk] ^ temp;
	}
	return w;
}
/**
* Updates a single block (16 bytes) using AES. The update will either
* encrypt or decrypt the block.
*
* @param w the key schedule.
* @param input the input block (an array of 32-bit words).
* @param output the updated output block.
*/
function updateBlock(w, input, output) {
	const Nr = w.length / 4 - 1;
	const m0 = mix[0];
	const m1 = mix[1];
	const m2 = mix[2];
	const m3 = mix[3];
	const sub = sbox;
	let a = input[0] ^ w[0];
	let b = input[1] ^ w[1];
	let c = input[2] ^ w[2];
	let d = input[3] ^ w[3];
	let i = 3;
	for (let round = 1; round < Nr; ++round) {
		const a2 = m0[a >>> 24] ^ m1[b >>> 16 & 255] ^ m2[c >>> 8 & 255] ^ m3[d & 255] ^ w[++i];
		const b2 = m0[b >>> 24] ^ m1[c >>> 16 & 255] ^ m2[d >>> 8 & 255] ^ m3[a & 255] ^ w[++i];
		const c2 = m0[c >>> 24] ^ m1[d >>> 16 & 255] ^ m2[a >>> 8 & 255] ^ m3[b & 255] ^ w[++i];
		d = m0[d >>> 24] ^ m1[a >>> 16 & 255] ^ m2[b >>> 8 & 255] ^ m3[c & 255] ^ w[++i];
		a = a2;
		b = b2;
		c = c2;
	}
	output[0] = sub[a >>> 24] << 24 ^ sub[b >>> 16 & 255] << 16 ^ sub[c >>> 8 & 255] << 8 ^ sub[d & 255] ^ w[++i];
	output[1] = sub[b >>> 24] << 24 ^ sub[c >>> 16 & 255] << 16 ^ sub[d >>> 8 & 255] << 8 ^ sub[a & 255] ^ w[++i];
	output[2] = sub[c >>> 24] << 24 ^ sub[d >>> 16 & 255] << 16 ^ sub[a >>> 8 & 255] << 8 ^ sub[b & 255] ^ w[++i];
	output[3] = sub[d >>> 24] << 24 ^ sub[a >>> 16 & 255] << 16 ^ sub[b >>> 8 & 255] << 8 ^ sub[c & 255] ^ w[i];
}
//#endregion
//#region src/lib/prng.ts
/**
* A javascript implementation of a cryptographically-secure
* Pseudo Random Number Generator (PRNG). The Fortuna algorithm is followed
* here though the use of SHA-256 is not enforced; when generating an
* a PRNG context, the hashing algorithm and block cipher used for
* the generator are specified via a plugin.
*
* @author Dave Longley
*
* Copyright (c) 2010-2014 Digital Bazaar, Inc.
*/
/**
* Creates a new PRNG context.
*
* A PRNG plugin must be passed in that will provide:
*
* 1. A function that initializes the key and seed of a PRNG context. It
*   will be given a 16 byte key and a 16 byte seed. Any key expansion
*   or transformation of the seed from a byte string into an array of
*   integers (or similar) should be performed.
* 2. The cryptographic function used by the generator. It takes a key and
*   a seed.
* 3. A seed increment function. It takes the seed and returns seed + 1.
* 4. An api to create a message digest.
*
* For an example, see random.js.
*
* @param plugin the PRNG plugin to use.
*/
function createPRNGContext(plugin) {
	const md = plugin.md;
	const pools = new Array(32);
	for (let i = 0; i < 32; ++i) pools[i] = md.create();
	const ctx = {
		plugin,
		key: [],
		seed: [],
		time: null,
		reseeds: 0,
		generated: 0,
		keyBytes: "",
		pools,
		pool: 0,
		generateSync(count) {
			const { cipher, increment, formatKey, formatSeed } = ctx.plugin;
			ctx.key = [];
			const b = new ByteStringBuffer();
			while (b.length() < count) {
				if (ctx.key.length === 0) _reseedSync();
				const bytes = cipher(ctx.key, ctx.seed);
				ctx.generated += bytes.length;
				b.putBytes(bytes);
				ctx.key = formatKey(cipher(ctx.key, increment(ctx.seed)));
				ctx.seed = formatSeed(cipher(ctx.key, ctx.seed));
			}
			return b.getBytes(count);
		},
		collect(bytes) {
			const count = bytes.length;
			for (let i = 0; i < count; ++i) {
				ctx.pools[ctx.pool].update(bytes.slice(i, i + 1));
				ctx.pool = ctx.pool === 31 ? 0 : ctx.pool + 1;
			}
		}
	};
	/**
	* Private function that synchronously reseeds a generator.
	*/
	function _reseedSync() {
		const needed = 32 - ctx.pools[0].messageLength << 5;
		ctx.collect(defaultSeedFile(needed));
		_seed();
	}
	/**
	* Private function that seeds a generator once enough bytes are available.
	*/
	function _seed() {
		ctx.reseeds++;
		const md = ctx.plugin.md.create();
		md.update(ctx.keyBytes);
		let _2powK = 1;
		for (let k = 0; k < 32; ++k) {
			if (ctx.reseeds % _2powK === 0) {
				md.update(ctx.pools[k].digest().getBytes());
				ctx.pools[k].start();
			}
			_2powK = _2powK << 1;
		}
		ctx.keyBytes = md.digest().getBytes();
		md.start();
		md.update(ctx.keyBytes);
		const seedBytes = md.digest().getBytes();
		ctx.key = ctx.plugin.formatKey(ctx.keyBytes);
		ctx.seed = ctx.plugin.formatSeed(seedBytes);
		ctx.generated = 0;
	}
	return ctx;
}
/**
* The built-in default seedFile. This seedFile is used when entropy
* is needed immediately.
*
* @param needed the number of bytes that are needed.
*
* @return the random bytes.
*/
function defaultSeedFile(needed) {
	const b = new ByteStringBuffer();
	let hi;
	let lo;
	let next;
	let seed = Math.floor(Math.random() * 65536);
	while (b.length() < needed) {
		lo = 16807 * (seed & 65535);
		hi = 16807 * (seed >> 16);
		lo += (hi & 32767) << 16;
		lo += hi >> 15;
		lo = (lo & 2147483647) + (lo >> 31);
		seed = lo & 4294967295;
		for (let i = 0; i < 3; ++i) {
			next = seed >>> (i << 3);
			next ^= Math.floor(Math.random() * 256);
			b.putByte(next & 255);
		}
	}
	return b.getBytes(needed);
}
//#endregion
//#region src/lib/sha256.ts
/**
* Secure Hash Algorithm with 256-bit digest (SHA-256) implementation.
*
* See FIPS 180-2 for details.
*
* @author Dave Longley
*
* Copyright (c) 2010-2015 Digital Bazaar, Inc.
*/
let _padding$2 = "";
let _initialized$2 = false;
let _k$1;
/**
* SHA-256 algorithm creator.
*
* @example
* ```ts
* import { sha256 } from 'rsa-oaep-encryption';
*
* const hash = sha256.create();
* hash.update('Hello, World!');
* const digest = hash.digest();
* console.log(digest.toHex()); // "dffd6021bb2bd5b0af676290809ec3a53191dd81c7f70a4b28688a362182986f"
* ```
*/
const sha256 = { create() {
	if (!_initialized$2) _init$2();
	let _state;
	let _input = new ByteStringBuffer();
	const _w = new Array(64);
	const md = {
		algorithm: "sha256",
		blockLength: 64,
		digestLength: 32,
		messageLength: 0,
		fullMessageLength: [],
		messageLengthSize: 8,
		start() {
			md.messageLength = 0;
			md.fullMessageLength = [];
			const int32s = md.messageLengthSize / 4;
			for (let i = 0; i < int32s; ++i) md.fullMessageLength.push(0);
			_input = new ByteStringBuffer();
			_state = {
				h0: 1779033703,
				h1: 3144134277,
				h2: 1013904242,
				h3: 2773480762,
				h4: 1359893119,
				h5: 2600822924,
				h6: 528734635,
				h7: 1541459225
			};
			return md;
		},
		update(msg) {
			const len = msg.length;
			md.messageLength += len;
			const lenPair = [len / 4294967296 >>> 0, len >>> 0];
			for (let i = md.fullMessageLength.length - 1; i >= 0; --i) {
				md.fullMessageLength[i] += lenPair[1];
				lenPair[1] = lenPair[0] + (md.fullMessageLength[i] / 4294967296 >>> 0);
				md.fullMessageLength[i] = md.fullMessageLength[i] >>> 0;
				lenPair[0] = lenPair[1] / 4294967296 >>> 0;
			}
			_input.putBytes(msg);
			_update$2(_state, _w, _input);
			if (_input.read > 2048 || _input.length() === 0) _input.compact();
			return md;
		},
		digest() {
			const finalBlock = new ByteStringBuffer();
			finalBlock.putBytes(_input.bytes());
			const overflow = md.fullMessageLength[md.fullMessageLength.length - 1] + md.messageLengthSize & md.blockLength - 1;
			finalBlock.putBytes(_padding$2.slice(0, md.blockLength - overflow));
			let next;
			let carry;
			let bits = md.fullMessageLength[0] * 8;
			for (let i = 0; i < md.fullMessageLength.length - 1; ++i) {
				next = md.fullMessageLength[i + 1] * 8;
				carry = next / 4294967296 >>> 0;
				bits += carry;
				finalBlock.putInt32(bits >>> 0);
				bits = next >>> 0;
			}
			finalBlock.putInt32(bits);
			const s2 = {
				h0: _state.h0,
				h1: _state.h1,
				h2: _state.h2,
				h3: _state.h3,
				h4: _state.h4,
				h5: _state.h5,
				h6: _state.h6,
				h7: _state.h7
			};
			_update$2(s2, _w, finalBlock);
			const rval = new ByteStringBuffer();
			rval.putInt32(s2.h0);
			rval.putInt32(s2.h1);
			rval.putInt32(s2.h2);
			rval.putInt32(s2.h3);
			rval.putInt32(s2.h4);
			rval.putInt32(s2.h5);
			rval.putInt32(s2.h6);
			rval.putInt32(s2.h7);
			return rval;
		}
	};
	md.start();
	return md;
} };
/**
* Initializes the constant tables.
*/
function _init$2() {
	_padding$2 = String.fromCharCode(128);
	_padding$2 += String.fromCharCode(0).repeat(64);
	_k$1 = [
		1116352408,
		1899447441,
		3049323471,
		3921009573,
		961987163,
		1508970993,
		2453635748,
		2870763221,
		3624381080,
		310598401,
		607225278,
		1426881987,
		1925078388,
		2162078206,
		2614888103,
		3248222580,
		3835390401,
		4022224774,
		264347078,
		604807628,
		770255983,
		1249150122,
		1555081692,
		1996064986,
		2554220882,
		2821834349,
		2952996808,
		3210313671,
		3336571891,
		3584528711,
		113926993,
		338241895,
		666307205,
		773529912,
		1294757372,
		1396182291,
		1695183700,
		1986661051,
		2177026350,
		2456956037,
		2730485921,
		2820302411,
		3259730800,
		3345764771,
		3516065817,
		3600352804,
		4094571909,
		275423344,
		430227734,
		506948616,
		659060556,
		883997877,
		958139571,
		1322822218,
		1537002063,
		1747873779,
		1955562222,
		2024104815,
		2227730452,
		2361852424,
		2428436474,
		2756734187,
		3204031479,
		3329325298
	];
	_initialized$2 = true;
}
/**
* Updates a SHA-256 state with the given byte buffer.
*
* @param s the SHA-256 state to update.
* @param w the array to use to store words.
* @param bytes the byte buffer to update with.
*/
function _update$2(s, w, bytes) {
	let t1;
	let t2;
	let s0;
	let s1;
	let ch;
	let maj;
	let i;
	let a;
	let b;
	let c;
	let d;
	let e;
	let f;
	let g;
	let h;
	let len = bytes.length();
	while (len >= 64) {
		for (i = 0; i < 16; ++i) w[i] = bytes.getInt32();
		for (; i < 64; ++i) {
			t1 = w[i - 2];
			t1 = (t1 >>> 17 | t1 << 15) ^ (t1 >>> 19 | t1 << 13) ^ t1 >>> 10;
			t2 = w[i - 15];
			t2 = (t2 >>> 7 | t2 << 25) ^ (t2 >>> 18 | t2 << 14) ^ t2 >>> 3;
			w[i] = t1 + w[i - 7] + t2 + w[i - 16] | 0;
		}
		a = s.h0;
		b = s.h1;
		c = s.h2;
		d = s.h3;
		e = s.h4;
		f = s.h5;
		g = s.h6;
		h = s.h7;
		for (i = 0; i < 64; ++i) {
			s1 = (e >>> 6 | e << 26) ^ (e >>> 11 | e << 21) ^ (e >>> 25 | e << 7);
			ch = g ^ e & (f ^ g);
			s0 = (a >>> 2 | a << 30) ^ (a >>> 13 | a << 19) ^ (a >>> 22 | a << 10);
			maj = a & b | c & (a ^ b);
			t1 = h + s1 + ch + _k$1[i] + w[i];
			t2 = s0 + maj;
			h = g;
			g = f;
			f = e;
			e = d + t1 >>> 0;
			d = c;
			c = b;
			b = a;
			a = t1 + t2 >>> 0;
		}
		s.h0 = s.h0 + a | 0;
		s.h1 = s.h1 + b | 0;
		s.h2 = s.h2 + c | 0;
		s.h3 = s.h3 + d | 0;
		s.h4 = s.h4 + e | 0;
		s.h5 = s.h5 + f | 0;
		s.h6 = s.h6 + g | 0;
		s.h7 = s.h7 + h | 0;
		len -= 64;
	}
}
//#endregion
//#region src/lib/random.ts
/**
* An API for getting cryptographically-secure random bytes. The bytes are
* generated using the Fortuna algorithm devised by Bruce Schneier and
* Niels Ferguson.
*
* Getting strong random bytes is not yet easy to do in javascript. The only
* truish random entropy that can be collected is from the mouse, keyboard, or
* from timing with respect to page loads, etc. This generator makes a poor
* attempt at providing random bytes when those sources haven't yet provided
* enough entropy to initially seed or to reseed the PRNG.
*
* @author Dave Longley
*
* Copyright (c) 2009-2014 Digital Bazaar, Inc.
*/
const _prng_aes_output = /* @__PURE__ */ new Array(4);
const _prng_aes_buffer = /* @__PURE__ */ new ByteStringBuffer();
const random = /* @__PURE__ */ createPRNGContext({
	formatKey(key) {
		const tmp = new ByteStringBuffer(key);
		return expandKey([
			tmp.getInt32(),
			tmp.getInt32(),
			tmp.getInt32(),
			tmp.getInt32()
		]);
	},
	formatSeed(seed) {
		const tmp = new ByteStringBuffer(seed);
		return [
			tmp.getInt32(),
			tmp.getInt32(),
			tmp.getInt32(),
			tmp.getInt32()
		];
	},
	cipher(key, seed) {
		updateBlock(key, seed, _prng_aes_output);
		_prng_aes_buffer.putInt32(_prng_aes_output[0]);
		_prng_aes_buffer.putInt32(_prng_aes_output[1]);
		_prng_aes_buffer.putInt32(_prng_aes_output[2]);
		_prng_aes_buffer.putInt32(_prng_aes_output[3]);
		return _prng_aes_buffer.getBytes();
	},
	increment(seed) {
		++seed[3];
		return seed;
	},
	md: sha256
});
//#endregion
//#region src/lib/pkcs1.ts
/**
* Encode the given RSAES-OAEP message (M) using key, with optional label (L)
* and seed.
*
* This method does not perform RSA encryption, it only encodes the message
* using RSAES-OAEP.
*
* @param key the RSA key to use.
* @param message the message to encode.
* @param options the options to use:
*          label an optional label to use.
*          seed the seed to use.
*          md the message digest object to use, undefined for SHA-1.
*          mgf1 optional mgf1 parameters:
*            md the message digest object to use for MGF1.
*
* @return the encoded message bytes.
*/
function encode_rsa_oaep(key, message, options) {
	const md = options.md;
	md.start();
	const mgf1Md = md;
	const keyLength = Math.ceil(key.bitLength() / 8);
	const maxLength = keyLength - 2 * md.digestLength - 2;
	md.update("");
	const lHash = md.digest();
	let PS = "";
	const PS_length = maxLength - message.length;
	for (let i = 0; i < PS_length; i++) PS += "\0";
	const DB = lHash.getBytes() + PS + "" + message;
	const seed = random.generateSync(md.digestLength);
	const maskedDB = xorBytes(DB, rsa_mgf1(seed, keyLength - md.digestLength - 1, mgf1Md), DB.length);
	return "\0" + xorBytes(seed, rsa_mgf1(maskedDB, md.digestLength, mgf1Md), seed.length) + maskedDB;
}
function rsa_mgf1(seed, maskLength, hash) {
	let t = "";
	const count = Math.ceil(maskLength / hash.digestLength);
	for (let i = 0; i < count; ++i) {
		const c = String.fromCharCode(i >> 24 & 255, i >> 16 & 255, i >> 8 & 255, i & 255);
		hash.start();
		hash.update(seed + c);
		t += hash.digest().getBytes();
	}
	return t.substring(0, maskLength);
}
//#endregion
//#region src/lib/rsa.ts
/**
* Javascript implementation of basic RSA algorithms.
*
* @author Dave Longley
*
* Copyright (c) 2010-2014 Digital Bazaar, Inc.
*
* The only algorithm currently supported for PKI is RSA.
*
* An RSA key is often stored in ASN.1 DER format. The SubjectPublicKeyInfo
* ASN.1 structure is composed of an algorithm of type AlgorithmIdentifier
* and a subjectPublicKey of type bit string.
*
* The AlgorithmIdentifier contains an Object Identifier (OID) and parameters
* for the algorithm, if any. In the case of RSA, there aren't any.
*
* SubjectPublicKeyInfo ::= SEQUENCE {
*   algorithm AlgorithmIdentifier,
*   subjectPublicKey BIT STRING
* }
*
* AlgorithmIdentifer ::= SEQUENCE {
*   algorithm OBJECT IDENTIFIER,
*   parameters ANY DEFINED BY algorithm OPTIONAL
* }
*
* For an RSA public key, the subjectPublicKey is:
*
* RSAPublicKey ::= SEQUENCE {
*   modulus            INTEGER,    -- n
*   publicExponent     INTEGER     -- e
* }
*
* PrivateKeyInfo ::= SEQUENCE {
*   version                   Version,
*   privateKeyAlgorithm       PrivateKeyAlgorithmIdentifier,
*   privateKey                PrivateKey,
*   attributes           [0]  IMPLICIT Attributes OPTIONAL
* }
*
* Version ::= INTEGER
* PrivateKeyAlgorithmIdentifier ::= AlgorithmIdentifier
* PrivateKey ::= OCTET STRING
* Attributes ::= SET OF Attribute
*
* An RSA private key as the following structure:
*
* RSAPrivateKey ::= SEQUENCE {
*   version Version,
*   modulus INTEGER, -- n
*   publicExponent INTEGER, -- e
*   privateExponent INTEGER, -- d
*   prime1 INTEGER, -- p
*   prime2 INTEGER, -- q
*   exponent1 INTEGER, -- d mod (p-1)
*   exponent2 INTEGER, -- d mod (q-1)
*   coefficient INTEGER -- (inverse of q) mod p
* }
*
* Version ::= INTEGER
*
* The OID for the RSA key algorithm is: 1.2.840.113549.1.1.1
*/
const RSAPublicKeyIOD = "1.2.840.113549.1.1.1";
/**
* NOTE: THIS METHOD IS DEPRECATED, use 'sign' on a private key object or
* 'encrypt' on a public key object instead.
*
* Performs RSA encryption.
*
* The parameter bt controls whether to put padding bytes before the
* message passed in. Set bt to either true or false to disable padding
* completely (in order to handle e.g. EMSA-PSS encoding seperately before),
* signaling whether the encryption operation is a public key operation
* (i.e. encrypting data) or not, i.e. private key operation (data signing).
*
* For PKCS#1 v1.5 padding pass in the block type to use, i.e. either 0x01
* (for signing) or 0x02 (for encryption). The key operation mode (private
* or public) is derived from this flag in that case).
*
* @param m the message to encrypt as a byte string.
* @param key the RSA key to use.
*
* @return the encrypted bytes as a string.
*/
function rsaEncrypt(m, key) {
	const k = Math.ceil(key.n.bitLength() / 8);
	const eb = new ByteStringBuffer();
	eb.putBytes(m);
	const yhex = createBigInteger(eb.toHex()).modPow(key.e, key.n).toString();
	const ab = new ArrayBuffer(k);
	const u8a = new Uint8Array(ab);
	let zeros = k - Math.ceil(yhex.length / 2);
	const prependedLength = zeros;
	while (zeros > 0) {
		u8a[prependedLength - zeros] = 0;
		--zeros;
	}
	let i = 0;
	if ((yhex.length & 1) === 1) {
		i = 1;
		u8a[prependedLength] = parseInt(yhex[0], 16);
	}
	for (; i < yhex.length; i += 2) u8a[prependedLength + Math.ceil(i / 2)] = parseInt(yhex.slice(i, i + 2), 16);
	return ab;
}
/**
* Sets an RSA public key from BigIntegers modulus and exponent.
*
* @param n the modulus.
* @param e the exponent.
*
* @return the public key.
*/
function setRsaPublicKey(n, e) {
	const key = {
		n,
		e
	};
	return { encrypt(data, schemeOptions) {
		return rsaEncrypt(encode_rsa_oaep(key.n, data, schemeOptions), key);
	} };
}
/**
* Converts a public key from an ASN.1 SubjectPublicKeyInfo or RSAPublicKey.
*
* @param obj the asn1 representation of a SubjectPublicKeyInfo or RSAPublicKey.
*
* @return the public key.
*/
function publicKeyFromAsn1(obj) {
	const publicKey = deconstructPublicKey(obj);
	if (!publicKey) throw new Error("Invalid RSAPublicKey.");
	if (derToOid(publicKey.publicKeyOid) !== RSAPublicKeyIOD) throw new Error("Cannot read public key. Unknown OID.");
	const rsaPublicKey = deconstructRSAPublicKey(publicKey.rsaPublicKey);
	if (!rsaPublicKey) throw new Error("ASN.1 object does not contain an RSAPublicKey.");
	const n = new ByteStringBuffer(rsaPublicKey.publicKeyModulus).toHex();
	const e = new ByteStringBuffer(rsaPublicKey.publicKeyExponent).toHex();
	return setRsaPublicKey(createBigInteger(n), createBigInteger(e));
}
/**
* Converts an RSA public key from PEM format.
*
* @param pemKey the PEM-formatted public key.
*
* @return the public key.
*/
function publicKeyFromPem(pemKey) {
	return publicKeyFromAsn1(fromDer(pemDecode(pemKey)));
}
//#endregion
//#region src/lib/sha1.ts
/**
* Secure Hash Algorithm with 160-bit digest (SHA-1) implementation.
*
* @author Dave Longley
*
* Copyright (c) 2010-2015 Digital Bazaar, Inc.
*/
let _padding$1 = "";
let _initialized$1 = false;
/**
* SHA-1 algorithm creator.
*
* @example
* ```ts
* import { sha1 } from 'rsa-oaep-encryption';
*
* const hash = sha1.create();
* hash.update('Hello, World!');
* const digest = hash.digest();
* console.log(digest.toHex()); // "0a0a9f2a6772942557ab5355d76af442f8f65e01"
* ```
*/
const sha1 = { create() {
	if (!_initialized$1) _init$1();
	let _state;
	let _input = new ByteStringBuffer();
	const _w = new Array(80);
	const md = {
		algorithm: "sha1",
		blockLength: 64,
		digestLength: 20,
		messageLength: 0,
		fullMessageLength: [],
		messageLengthSize: 8,
		start() {
			md.messageLength = 0;
			md.fullMessageLength = [];
			const int32s = md.messageLengthSize / 4;
			for (let i = 0; i < int32s; ++i) md.fullMessageLength.push(0);
			_input = new ByteStringBuffer();
			_state = {
				h0: 1732584193,
				h1: 4023233417,
				h2: 2562383102,
				h3: 271733878,
				h4: 3285377520
			};
			return md;
		},
		update(msg) {
			const len = msg.length;
			md.messageLength += len;
			const lenPair = [len / 4294967296 >>> 0, len >>> 0];
			for (let i = md.fullMessageLength.length - 1; i >= 0; --i) {
				md.fullMessageLength[i] += lenPair[1];
				lenPair[1] = lenPair[0] + (md.fullMessageLength[i] / 4294967296 >>> 0);
				md.fullMessageLength[i] = md.fullMessageLength[i] >>> 0;
				lenPair[0] = lenPair[1] / 4294967296 >>> 0;
			}
			_input.putBytes(msg);
			_update$1(_state, _w, _input);
			if (_input.read > 2048 || _input.length() === 0) _input.compact();
			return md;
		},
		digest() {
			const finalBlock = new ByteStringBuffer();
			finalBlock.putBytes(_input.bytes());
			const overflow = md.fullMessageLength[md.fullMessageLength.length - 1] + md.messageLengthSize & md.blockLength - 1;
			finalBlock.putBytes(_padding$1.slice(0, md.blockLength - overflow));
			let next;
			let carry;
			let bits = md.fullMessageLength[0] * 8;
			for (let i = 0; i < md.fullMessageLength.length - 1; ++i) {
				next = md.fullMessageLength[i + 1] * 8;
				carry = next / 4294967296 >>> 0;
				bits += carry;
				finalBlock.putInt32(bits >>> 0);
				bits = next >>> 0;
			}
			finalBlock.putInt32(bits);
			const s2 = {
				h0: _state.h0,
				h1: _state.h1,
				h2: _state.h2,
				h3: _state.h3,
				h4: _state.h4
			};
			_update$1(s2, _w, finalBlock);
			const rval = new ByteStringBuffer();
			rval.putInt32(s2.h0);
			rval.putInt32(s2.h1);
			rval.putInt32(s2.h2);
			rval.putInt32(s2.h3);
			rval.putInt32(s2.h4);
			return rval;
		}
	};
	md.start();
	return md;
} };
/**
* Initializes the constant tables.
*/
function _init$1() {
	_padding$1 = String.fromCharCode(128);
	_padding$1 += String.fromCharCode(0).repeat(64);
	_initialized$1 = true;
}
/**
* Updates a SHA-1 state with the given byte buffer.
*
* @param s the SHA-1 state to update.
* @param w the array to use to store words.
* @param bytes the byte buffer to update with.
*/
function _update$1(s, w, bytes) {
	let t;
	let a;
	let b;
	let c;
	let d;
	let e;
	let f;
	let i;
	let len = bytes.length();
	while (len >= 64) {
		a = s.h0;
		b = s.h1;
		c = s.h2;
		d = s.h3;
		e = s.h4;
		for (i = 0; i < 16; ++i) {
			t = bytes.getInt32();
			w[i] = t;
			f = d ^ b & (c ^ d);
			t = (a << 5 | a >>> 27) + f + e + 1518500249 + t;
			e = d;
			d = c;
			c = (b << 30 | b >>> 2) >>> 0;
			b = a;
			a = t;
		}
		for (; i < 20; ++i) {
			t = w[i - 3] ^ w[i - 8] ^ w[i - 14] ^ w[i - 16];
			t = t << 1 | t >>> 31;
			w[i] = t;
			f = d ^ b & (c ^ d);
			t = (a << 5 | a >>> 27) + f + e + 1518500249 + t;
			e = d;
			d = c;
			c = (b << 30 | b >>> 2) >>> 0;
			b = a;
			a = t;
		}
		for (; i < 32; ++i) {
			t = w[i - 3] ^ w[i - 8] ^ w[i - 14] ^ w[i - 16];
			t = t << 1 | t >>> 31;
			w[i] = t;
			f = b ^ c ^ d;
			t = (a << 5 | a >>> 27) + f + e + 1859775393 + t;
			e = d;
			d = c;
			c = (b << 30 | b >>> 2) >>> 0;
			b = a;
			a = t;
		}
		for (; i < 40; ++i) {
			t = w[i - 6] ^ w[i - 16] ^ w[i - 28] ^ w[i - 32];
			t = t << 2 | t >>> 30;
			w[i] = t;
			f = b ^ c ^ d;
			t = (a << 5 | a >>> 27) + f + e + 1859775393 + t;
			e = d;
			d = c;
			c = (b << 30 | b >>> 2) >>> 0;
			b = a;
			a = t;
		}
		for (; i < 60; ++i) {
			t = w[i - 6] ^ w[i - 16] ^ w[i - 28] ^ w[i - 32];
			t = t << 2 | t >>> 30;
			w[i] = t;
			f = b & c | d & (b ^ c);
			t = (a << 5 | a >>> 27) + f + e + 2400959708 + t;
			e = d;
			d = c;
			c = (b << 30 | b >>> 2) >>> 0;
			b = a;
			a = t;
		}
		for (; i < 80; ++i) {
			t = w[i - 6] ^ w[i - 16] ^ w[i - 28] ^ w[i - 32];
			t = t << 2 | t >>> 30;
			w[i] = t;
			f = b ^ c ^ d;
			t = (a << 5 | a >>> 27) + f + e + 3395469782 + t;
			e = d;
			d = c;
			c = (b << 30 | b >>> 2) >>> 0;
			b = a;
			a = t;
		}
		s.h0 = s.h0 + a | 0;
		s.h1 = s.h1 + b | 0;
		s.h2 = s.h2 + c | 0;
		s.h3 = s.h3 + d | 0;
		s.h4 = s.h4 + e | 0;
		len -= 64;
	}
}
//#endregion
//#region src/lib/sha512.ts
/**
* Secure Hash Algorithm with a 1024-bit block size implementation.
*
* This includes: SHA-512, SHA-384, SHA-512/224, and SHA-512/256. For
* SHA-256 (block size 512 bits), see sha256.js.
*
* See FIPS 180-4 for details.
*
* @author Dave Longley
*
* Copyright (c) 2014-2015 Digital Bazaar, Inc.
*/
let _padding = "";
let _initialized = false;
let _k;
let _states;
/**
* SHA-384 algorithm creator.
*
* @example
* ```ts
* import { sha384 } from 'rsa-oaep-encryption';
*
* const hash = sha384.create();
* hash.update('Hello, World!');
* const digest = hash.digest();
* console.log(digest.toHex());
* // "5485cc9b3365b4305dfb4e8c6a5c6eb8b8c08e9cd3d0e3c5f2b8c7c8d..."
* ```
*/
const sha384 = { create() {
	return sha2.create("SHA-384");
} };
/**
* SHA-512 algorithm creator.
*
* @example
* ```ts
* import { sha512 } from 'rsa-oaep-encryption';
*
* const hash = sha512.create();
* hash.update('Hello, World!');
* const digest = hash.digest();
* console.log(digest.toHex());
* // "374d794a95cdcfd8b35993185fef9ba368f160d8daf432d08ba9f1ed1e5abe6c..."
* ```
*/
const sha512 = { create() {
	return sha2.create("SHA-512");
} };
const sha2 = { create(algorithm) {
	if (!_initialized) _init();
	const _state = _states[algorithm];
	let _h;
	let _input = new ByteStringBuffer();
	const _w = new Array(80);
	for (let wi = 0; wi < 80; ++wi) _w[wi] = new Array(2);
	let digestLength = 64;
	switch (algorithm) {
		case "SHA-384":
			digestLength = 48;
			break;
	}
	const md = {
		algorithm: algorithm.replace("-", "").toLowerCase(),
		blockLength: 128,
		digestLength,
		messageLength: 0,
		fullMessageLength: [],
		messageLengthSize: 16,
		start() {
			md.messageLength = 0;
			md.fullMessageLength = [];
			const int32s = md.messageLengthSize / 4;
			for (let i = 0; i < int32s; ++i) md.fullMessageLength.push(0);
			_input = new ByteStringBuffer();
			_h = new Array(_state.length);
			for (let i = 0; i < _state.length; ++i) _h[i] = _state[i].slice(0);
			return md;
		},
		update(msg) {
			const len = msg.length;
			md.messageLength += len;
			const lenPair = [len / 4294967296 >>> 0, len >>> 0];
			for (let i = md.fullMessageLength.length - 1; i >= 0; --i) {
				md.fullMessageLength[i] += lenPair[1];
				lenPair[1] = lenPair[0] + (md.fullMessageLength[i] / 4294967296 >>> 0);
				md.fullMessageLength[i] = md.fullMessageLength[i] >>> 0;
				lenPair[0] = lenPair[1] / 4294967296 >>> 0;
			}
			_input.putBytes(msg);
			_update(_h, _w, _input);
			if (_input.read > 2048 || _input.length() === 0) _input.compact();
			return md;
		},
		digest() {
			const finalBlock = new ByteStringBuffer();
			finalBlock.putBytes(_input.bytes());
			const overflow = md.fullMessageLength[md.fullMessageLength.length - 1] + md.messageLengthSize & md.blockLength - 1;
			finalBlock.putBytes(_padding.slice(0, md.blockLength - overflow));
			let next;
			let carry;
			let bits = md.fullMessageLength[0] * 8;
			for (let i = 0; i < md.fullMessageLength.length - 1; ++i) {
				next = md.fullMessageLength[i + 1] * 8;
				carry = next / 4294967296 >>> 0;
				bits += carry;
				finalBlock.putInt32(bits >>> 0);
				bits = next >>> 0;
			}
			finalBlock.putInt32(bits);
			const h = new Array(_h.length);
			for (let i = 0; i < _h.length; ++i) h[i] = _h[i].slice(0);
			_update(h, _w, finalBlock);
			const rval = new ByteStringBuffer();
			let hlen;
			if (algorithm === "SHA-512") hlen = h.length;
			else hlen = h.length - 2;
			for (let i = 0; i < hlen; ++i) {
				rval.putInt32(h[i][0]);
				rval.putInt32(h[i][1]);
			}
			return rval;
		}
	};
	md.start();
	return md;
} };
/**
* Initializes the constant tables.
*/
function _init() {
	_padding = String.fromCharCode(128);
	_padding += String.fromCharCode(0).repeat(128);
	_k = [
		[1116352408, 3609767458],
		[1899447441, 602891725],
		[3049323471, 3964484399],
		[3921009573, 2173295548],
		[961987163, 4081628472],
		[1508970993, 3053834265],
		[2453635748, 2937671579],
		[2870763221, 3664609560],
		[3624381080, 2734883394],
		[310598401, 1164996542],
		[607225278, 1323610764],
		[1426881987, 3590304994],
		[1925078388, 4068182383],
		[2162078206, 991336113],
		[2614888103, 633803317],
		[3248222580, 3479774868],
		[3835390401, 2666613458],
		[4022224774, 944711139],
		[264347078, 2341262773],
		[604807628, 2007800933],
		[770255983, 1495990901],
		[1249150122, 1856431235],
		[1555081692, 3175218132],
		[1996064986, 2198950837],
		[2554220882, 3999719339],
		[2821834349, 766784016],
		[2952996808, 2566594879],
		[3210313671, 3203337956],
		[3336571891, 1034457026],
		[3584528711, 2466948901],
		[113926993, 3758326383],
		[338241895, 168717936],
		[666307205, 1188179964],
		[773529912, 1546045734],
		[1294757372, 1522805485],
		[1396182291, 2643833823],
		[1695183700, 2343527390],
		[1986661051, 1014477480],
		[2177026350, 1206759142],
		[2456956037, 344077627],
		[2730485921, 1290863460],
		[2820302411, 3158454273],
		[3259730800, 3505952657],
		[3345764771, 106217008],
		[3516065817, 3606008344],
		[3600352804, 1432725776],
		[4094571909, 1467031594],
		[275423344, 851169720],
		[430227734, 3100823752],
		[506948616, 1363258195],
		[659060556, 3750685593],
		[883997877, 3785050280],
		[958139571, 3318307427],
		[1322822218, 3812723403],
		[1537002063, 2003034995],
		[1747873779, 3602036899],
		[1955562222, 1575990012],
		[2024104815, 1125592928],
		[2227730452, 2716904306],
		[2361852424, 442776044],
		[2428436474, 593698344],
		[2756734187, 3733110249],
		[3204031479, 2999351573],
		[3329325298, 3815920427],
		[3391569614, 3928383900],
		[3515267271, 566280711],
		[3940187606, 3454069534],
		[4118630271, 4000239992],
		[116418474, 1914138554],
		[174292421, 2731055270],
		[289380356, 3203993006],
		[460393269, 320620315],
		[685471733, 587496836],
		[852142971, 1086792851],
		[1017036298, 365543100],
		[1126000580, 2618297676],
		[1288033470, 3409855158],
		[1501505948, 4234509866],
		[1607167915, 987167468],
		[1816402316, 1246189591]
	];
	_states = {
		"SHA-512": [
			[1779033703, 4089235720],
			[3144134277, 2227873595],
			[1013904242, 4271175723],
			[2773480762, 1595750129],
			[1359893119, 2917565137],
			[2600822924, 725511199],
			[528734635, 4215389547],
			[1541459225, 327033209]
		],
		"SHA-384": [
			[3418070365, 3238371032],
			[1654270250, 914150663],
			[2438529370, 812702999],
			[355462360, 4144912697],
			[1731405415, 4290775857],
			[2394180231, 1750603025],
			[3675008525, 1694076839],
			[1203062813, 3204075428]
		]
	};
	_initialized = true;
}
/**
* Updates a SHA-512 state with the given byte buffer.
*
* @param s the SHA-512 state to update.
* @param w the array to use to store words.
* @param bytes the byte buffer to update with.
*/
function _update(s, w, bytes) {
	let t1_hi;
	let t1_lo;
	let t2_hi;
	let t2_lo;
	let s0_hi;
	let s0_lo;
	let s1_hi;
	let s1_lo;
	let ch_hi;
	let ch_lo;
	let maj_hi;
	let maj_lo;
	let a_hi;
	let a_lo;
	let b_hi;
	let b_lo;
	let c_hi;
	let c_lo;
	let d_hi;
	let d_lo;
	let e_hi;
	let e_lo;
	let f_hi;
	let f_lo;
	let g_hi;
	let g_lo;
	let h_hi;
	let h_lo;
	let i;
	let hi;
	let lo;
	let w2;
	let w7;
	let w15;
	let w16;
	let len = bytes.length();
	while (len >= 128) {
		for (i = 0; i < 16; ++i) {
			w[i][0] = bytes.getInt32() >>> 0;
			w[i][1] = bytes.getInt32() >>> 0;
		}
		for (; i < 80; ++i) {
			w2 = w[i - 2];
			hi = w2[0];
			lo = w2[1];
			t1_hi = ((hi >>> 19 | lo << 13) ^ (lo >>> 29 | hi << 3) ^ hi >>> 6) >>> 0;
			t1_lo = ((hi << 13 | lo >>> 19) ^ (lo << 3 | hi >>> 29) ^ (hi << 26 | lo >>> 6)) >>> 0;
			w15 = w[i - 15];
			hi = w15[0];
			lo = w15[1];
			t2_hi = ((hi >>> 1 | lo << 31) ^ (hi >>> 8 | lo << 24) ^ hi >>> 7) >>> 0;
			t2_lo = ((hi << 31 | lo >>> 1) ^ (hi << 24 | lo >>> 8) ^ (hi << 25 | lo >>> 7)) >>> 0;
			w7 = w[i - 7];
			w16 = w[i - 16];
			lo = t1_lo + w7[1] + t2_lo + w16[1];
			w[i][0] = t1_hi + w7[0] + t2_hi + w16[0] + (lo / 4294967296 >>> 0) >>> 0;
			w[i][1] = lo >>> 0;
		}
		a_hi = s[0][0];
		a_lo = s[0][1];
		b_hi = s[1][0];
		b_lo = s[1][1];
		c_hi = s[2][0];
		c_lo = s[2][1];
		d_hi = s[3][0];
		d_lo = s[3][1];
		e_hi = s[4][0];
		e_lo = s[4][1];
		f_hi = s[5][0];
		f_lo = s[5][1];
		g_hi = s[6][0];
		g_lo = s[6][1];
		h_hi = s[7][0];
		h_lo = s[7][1];
		for (i = 0; i < 80; ++i) {
			s1_hi = ((e_hi >>> 14 | e_lo << 18) ^ (e_hi >>> 18 | e_lo << 14) ^ (e_lo >>> 9 | e_hi << 23)) >>> 0;
			s1_lo = ((e_hi << 18 | e_lo >>> 14) ^ (e_hi << 14 | e_lo >>> 18) ^ (e_lo << 23 | e_hi >>> 9)) >>> 0;
			ch_hi = (g_hi ^ e_hi & (f_hi ^ g_hi)) >>> 0;
			ch_lo = (g_lo ^ e_lo & (f_lo ^ g_lo)) >>> 0;
			s0_hi = ((a_hi >>> 28 | a_lo << 4) ^ (a_lo >>> 2 | a_hi << 30) ^ (a_lo >>> 7 | a_hi << 25)) >>> 0;
			s0_lo = ((a_hi << 4 | a_lo >>> 28) ^ (a_lo << 30 | a_hi >>> 2) ^ (a_lo << 25 | a_hi >>> 7)) >>> 0;
			maj_hi = (a_hi & b_hi | c_hi & (a_hi ^ b_hi)) >>> 0;
			maj_lo = (a_lo & b_lo | c_lo & (a_lo ^ b_lo)) >>> 0;
			lo = h_lo + s1_lo + ch_lo + _k[i][1] + w[i][1];
			t1_hi = h_hi + s1_hi + ch_hi + _k[i][0] + w[i][0] + (lo / 4294967296 >>> 0) >>> 0;
			t1_lo = lo >>> 0;
			lo = s0_lo + maj_lo;
			t2_hi = s0_hi + maj_hi + (lo / 4294967296 >>> 0) >>> 0;
			t2_lo = lo >>> 0;
			h_hi = g_hi;
			h_lo = g_lo;
			g_hi = f_hi;
			g_lo = f_lo;
			f_hi = e_hi;
			f_lo = e_lo;
			lo = d_lo + t1_lo;
			e_hi = d_hi + t1_hi + (lo / 4294967296 >>> 0) >>> 0;
			e_lo = lo >>> 0;
			d_hi = c_hi;
			d_lo = c_lo;
			c_hi = b_hi;
			c_lo = b_lo;
			b_hi = a_hi;
			b_lo = a_lo;
			lo = t1_lo + t2_lo;
			a_hi = t1_hi + t2_hi + (lo / 4294967296 >>> 0) >>> 0;
			a_lo = lo >>> 0;
		}
		lo = s[0][1] + a_lo;
		s[0][0] = s[0][0] + a_hi + (lo / 4294967296 >>> 0) >>> 0;
		s[0][1] = lo >>> 0;
		lo = s[1][1] + b_lo;
		s[1][0] = s[1][0] + b_hi + (lo / 4294967296 >>> 0) >>> 0;
		s[1][1] = lo >>> 0;
		lo = s[2][1] + c_lo;
		s[2][0] = s[2][0] + c_hi + (lo / 4294967296 >>> 0) >>> 0;
		s[2][1] = lo >>> 0;
		lo = s[3][1] + d_lo;
		s[3][0] = s[3][0] + d_hi + (lo / 4294967296 >>> 0) >>> 0;
		s[3][1] = lo >>> 0;
		lo = s[4][1] + e_lo;
		s[4][0] = s[4][0] + e_hi + (lo / 4294967296 >>> 0) >>> 0;
		s[4][1] = lo >>> 0;
		lo = s[5][1] + f_lo;
		s[5][0] = s[5][0] + f_hi + (lo / 4294967296 >>> 0) >>> 0;
		s[5][1] = lo >>> 0;
		lo = s[6][1] + g_lo;
		s[6][0] = s[6][0] + g_hi + (lo / 4294967296 >>> 0) >>> 0;
		s[6][1] = lo >>> 0;
		lo = s[7][1] + h_lo;
		s[7][0] = s[7][0] + h_hi + (lo / 4294967296 >>> 0) >>> 0;
		s[7][1] = lo >>> 0;
		len -= 128;
	}
}
//#endregion
//#region src/mod.ts
/**
* Import a RSA public key from a PEM format string.
*
* @param pem - The PEM format string containing the public key.
* @returns An RSAPublicKey object that can be used to encrypt data.
* @throws {Error} If the PEM format is invalid or the key cannot be parsed.
*
* @example
* ```ts
* import { importPublicKey, sha256 } from 'rsa-oaep-encryption';
*
* const PUBLIC_KEY = `-----BEGIN PUBLIC KEY-----
* MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEA...
* -----END PUBLIC KEY-----`;
*
* const publicKey = importPublicKey(PUBLIC_KEY);
* const encrypted = publicKey.encrypt('Hello, World!', sha256.create());
* ```
*/
function importPublicKey(pem) {
	const publicKey = publicKeyFromPem(pem);
	return { encrypt(data, hash) {
		return publicKey.encrypt(data, { md: hash });
	} };
}
//#endregion
exports.ByteStringBuffer = ByteStringBuffer;
exports.importPublicKey = importPublicKey;
exports.sha1 = sha1;
exports.sha256 = sha256;
exports.sha384 = sha384;
exports.sha512 = sha512;

  return module.exports
})()
