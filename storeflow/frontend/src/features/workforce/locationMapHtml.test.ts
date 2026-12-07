import {describe, expect, it} from 'vitest';
import {locationMapHtml, parseMapPoint} from './locationMapHtml';
describe('map selection boundary', () => {
  it('accepts only valid geographic coordinates from the map', () => {
    expect(parseMapPoint('{"latitude":37.5,"longitude":127}')).toEqual({latitude:37.5,longitude:127});
    for (const value of ['null','{}','not-json','{"latitude":91,"longitude":127}','{"latitude":"37.5","longitude":127}']) expect(parseMapPoint(value)).toBeNull();
  });
  it('shows attribution and the fixed 100m radius without auto-selecting a default location', () => {
    const html=locationMapHtml({latitude:37.5,longitude:127});
    expect(html).toContain('radius:100');
    expect(html).toContain('https://www.openstreetmap.org/copyright');
    expect(html).toContain("map.on('click'");
    expect(() => locationMapHtml({latitude:NaN,longitude:127})).toThrow();
  });
});
