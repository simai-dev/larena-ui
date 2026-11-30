class SfViewTable extends HTMLElement {
  connectedCallback() {
    if (this.dataset.larenaCarrierReady === '1') {
      return;
    }

    this.dataset.larenaCarrierReady = '1';
    this.setAttribute('role', this.getAttribute('role') || 'table');
  }
}

if (!customElements.get('sf-view-table')) {
  customElements.define('sf-view-table', SfViewTable);
}
