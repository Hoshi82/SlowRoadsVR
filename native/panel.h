#pragma once
#include <cmath>
// The screen lies in the same level coordinate system as the driver's seat.
struct PanelSpace {
 float x=0,y=0,z=0,c=1,s=0;
 void center(const HmdMatrix34_t& head){
  const auto& m=head.m;
  const float yaw=std::hypot(m[0][2],m[2][2])>.0001f?
    std::atan2(m[0][2],m[2][2]):std::atan2(-m[2][0],m[0][0]);
  x=m[0][3];y=m[1][3];z=m[2][3];c=std::cos(yaw);s=std::sin(yaw);
 }
 HmdMatrix34_t relativeEye(const HmdMatrix34_t& head,const HmdMatrix34_t& eye) const {
  HmdMatrix34_t result{};
  for(int j=0;j<4;j++){
   float t[3]{};
   for(int i=0;i<3;i++)
    for(int k=0;k<3;k++)t[i]+=head.m[i][k]*eye.m[k][j];
   if(j==3){t[0]+=head.m[0][3]-x;t[1]+=head.m[1][3]-y;t[2]+=head.m[2][3]-z;}
   result.m[0][j]=c*t[0]-s*t[2];
   result.m[1][j]=t[1];
   result.m[2][j]=s*t[0]+c*t[2];
  }
  return result;
 }
};
