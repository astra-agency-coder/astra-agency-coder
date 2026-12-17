import 'dart:typed_data';

import 'package:dio/dio.dart';
import 'package:gal/gal.dart';

/// Mobile: download bytes and store into the system gallery.
Future<bool> saveNetworkImageImpl(String url) async {
  try {
    final res = await Dio().get<List<int>>(
      url,
      options: Options(responseType: ResponseType.bytes),
    );
    final bytes = Uint8List.fromList(res.data ?? const []);
    if (bytes.isEmpty) return false;
    await Gal.putImageBytes(bytes);
    return true;
  } catch (_) {
    return false;
  }
}
