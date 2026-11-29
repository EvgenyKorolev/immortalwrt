'use strict';
'require view';
'require form';
'require fs';
'require uci';

return view.extend({
  load: function() {
    return uci.load('belmax').then(function() {
      // Создаём секцию коллектора если нет
      if (uci.sections('belmax', 'mesh_collector').length === 0) {
        uci.add('belmax', 'mesh_collector', 'mesh_collector');
        uci.set('belmax', 'mesh_collector', 'enabled', '0');
        uci.set('belmax', 'mesh_collector', 'port', '8080');
        uci.set('belmax', 'mesh_collector', 'stale_after', '90');
      }
      // Создаём секцию агента если нет
      if (uci.sections('belmax', 'mesh_monitor').length === 0) {
        uci.add('belmax', 'mesh_monitor', 'mesh_monitor');
        uci.set('belmax', 'mesh_monitor', 'enabled', '1');
        uci.set('belmax', 'mesh_monitor', 'interval', '30');
        uci.set('belmax', 'mesh_monitor', 'collector_url',
              'http://192.168.1.3:8080/api/mesh-data');
      }
    });
  },

  render: function(data) {
    var m, s, o;

    m = new form.Map('belmax', _('Graph Visualization'),
      _('Настройки агента мониторинга и коллектора данных'));

    // Секция агента мониторинга
    s = m.section(form.TypedSection, 'mesh_monitor', _('Mesh Monitor Agent'));
    s.anonymous = true;
    s.addremove = false;

    o = s.option(form.Flag, 'enabled', _('Enable Agent'),
      _('Автоматически запускать агент мониторинга'));
    o.rmempty = false;
    o.default = '1';

    o = s.option(form.Value, 'collector_url', _('Collector URL'),
      _('Полный URL коллектора (включая http://)'));
    o.datatype = 'string';
    o.placeholder = 'http://192.168.1.3:8080/api/mesh-data';
    o.rmempty = false;

    o = s.option(form.Value, 'interval', _('Interval (sec)'),
      _('Интервал отправки данных в секундах'));
    o.datatype = 'and(uinteger, min(5), max(3600))';
    o.placeholder = '30';
    o.rmempty = false;

    // Секция коллектора
    s = m.section(form.TypedSection, 'mesh_collector', _('Mesh Collector'),
      _('Сервер визуализации топологии. Включайте только на ОДНОМ устройстве сети.'));
    s.anonymous = true;
    s.addremove = false;

    o = s.option(form.Flag, 'enabled', _('Enable Collector'),
      _('Запускать коллектор на этом устройстве'));
    o.rmempty = false;
    o.default = '0';

    o = s.option(form.Value, 'port', _('Listen port'),
      _('TCP-порт веб-интерфейса и API. Применяется после перезагрузки устройства'));
    o.datatype = 'port';
    o.placeholder = '8080';
    o.rmempty = false;

    o = s.option(form.Value, 'stale_after', _('Stale after (sec)'),
      _('Через сколько секунд без данных считать ноду неактивной'));
    o.datatype = 'and(uinteger, min(10), max(3600))';
    o.placeholder = '90';
    o.rmempty = false;

    // Статус сервиса коллектора
    o = s.option(form.DummyValue, '_state', _('Service state'));
    o.load = function() {
      return fs.exec('/etc/init.d/mesh-collector', ['status'])
        .then(function(res) {
          return ((res.stdout || '') + (res.stderr || '')).trim() || 'unknown';
        })
        .catch(function() { return 'unknown'; });
    };

    // Web UI URL коллектора (показываем только если включён)
    o = s.option(form.DummyValue, '_webui', _('Web UI'));
    o.rawhtml = true;
    o.depends({ enabled: '1' });
    o.cfgvalue = function(section_id) {
      var port = this.map.data.get('belmax', section_id, 'port') || '8080';
      var url = 'http://' + window.location.hostname + ':' + port + '/';
      return '<a href="' + url + '" target="_blank" rel="noopener">' + url + '</a>';
    };

    return m.render();
  }
});