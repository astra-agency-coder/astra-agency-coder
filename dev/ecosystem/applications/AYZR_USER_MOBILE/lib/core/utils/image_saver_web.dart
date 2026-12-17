import 'dart:html' as html;

/// Web: browser download (keeps the app free of extra web plugins).
Future<bool> saveNetworkImageImpl(String url) async {
  try {
    final name = 'ayzr-fx-${DateTime.now().millisecondsSinceEpoch}.png';
    final anchor = html.AnchorElement(href: url)
      ..download = name
      ..target = '_blank';
    html.document.body?.append(anchor);
    anchor.click();
    anchor.remove();
    return true;
  } catch (_) {
    return false;
  }
}
