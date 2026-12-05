(function (angular, CRM) {
  'use strict';

  const ts = CRM.ts('berlindistricts');
  angular
    .module('berlinDashletHeight', CRM.angRequires('berlinDashletHeight'))
    .component('berlinDashletHeight', {
      bindings: { dashlet: '<' },
      template: `<label><span>{{$ctrl.ts('Height')}}</span>
        <select ng-model="$ctrl.height" ng-change="$ctrl.save()"
          ng-attr-aria-label="{{$ctrl.ts('Height for %1', {1: $ctrl.dashlet.label})}}">
          <option value="auto">{{ $ctrl.ts('Automatic') }}</option><option value="300">300 px</option>
          <option value="500">500 px</option><option value="700">700 px</option>
        </select></label>`,
      controller: [
        '$element',
        function ($element) {
          this.ts = ts;
          const widget = $element[0].closest('crm-dashlet');
          let key;

          function apply(height) {
            if (['300', '500', '700'].includes(height)) {
              widget.style.setProperty('--berlin-dashlet-height', height + 'px');
              widget.classList.add('berlin-dashlet-sized');
            } else {
              widget.style.removeProperty('--berlin-dashlet-height');
              widget.classList.remove('berlin-dashlet-sized');
            }
          }

          this.$onInit = () => {
            key = ['berlinDashletHeight', CRM.config.cid, this.dashlet.id].join('.');
            this.height = CRM.cache.get(key, 'auto');
            apply(this.height);
          };
          this.save = () => {
            CRM.cache.set(key, this.height);
            apply(this.height);
          };
        },
      ],
    });
})(angular, CRM);
