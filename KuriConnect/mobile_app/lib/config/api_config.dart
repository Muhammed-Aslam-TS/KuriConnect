class ApiConfig {
  ApiConfig._();

  static const String baseUrl = String.fromEnvironment(
    'API_BASE_URL',
    defaultValue: 'http://192.168.1.9:5000/api/v1',
    // defaultValue: 'http://100.99.201.118:5000/api/v1',

  );
}

