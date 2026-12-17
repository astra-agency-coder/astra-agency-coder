import 'image_saver_stub.dart'
    if (dart.library.html) 'image_saver_web.dart'
    if (dart.library.io) 'image_saver_io.dart';

/// Saves a network image locally:
/// - Web: triggers a browser download of the file.
/// - Android/iOS: saves into the system gallery (media store / photos).
/// Returns true on success so the UI can toast the localized result.
Future<bool> saveNetworkImage(String url) => saveNetworkImageImpl(url);
