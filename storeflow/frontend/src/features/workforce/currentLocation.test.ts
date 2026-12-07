import {beforeEach, describe, expect, it, vi} from 'vitest';
vi.mock('expo-location',()=>({requestForegroundPermissionsAsync:vi.fn(),getCurrentPositionAsync:vi.fn(),Accuracy:{High:4},PermissionStatus:{GRANTED:'granted'}}));
import * as Location from 'expo-location';
import {currentLocation} from './currentLocation';
describe('location accuracy',()=>{
  beforeEach(()=>{vi.mocked(Location.requestForegroundPermissionsAsync).mockResolvedValue({status:Location.PermissionStatus.GRANTED,granted:true,canAskAgain:true,expires:'never'});});
  it('allows imprecise centering but rejects the same fix for staff clocking',async()=>{
    vi.mocked(Location.getCurrentPositionAsync).mockResolvedValue({coords:{latitude:37.5,longitude:127,accuracy:800,altitude:null,altitudeAccuracy:null,heading:null,speed:null},timestamp:Date.now()});
    await expect(currentLocation(false)).resolves.toMatchObject({accuracy:800});
    await expect(currentLocation()).rejects.toThrow('위치 오차');
  });
});
