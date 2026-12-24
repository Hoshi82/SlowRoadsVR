#include <string>
#include <cctype>
void panelSize(std::string id,UINT& w,UINT& h);
#ifndef SR_OPENXR
void nativeSize(IVRSystem* sys,const wchar_t* mode,UINT& w,UINT& h){
 std::string id;
 if(!sys){
  id=!wcscmp(mode,L"quest-test")?"Meta Quest 3":"Bigscreen Beyond 2e";
  w=h=!wcscmp(mode,L"beyond-test")?3560:2560;
 }
 else{
  sys->GetRecommendedRenderTargetSize(&w,&h);
  for(auto prop:{Prop_ModelNumber_String,Prop_ManufacturerName_String,Prop_RenderModelName_String}){
   char label[512]={};
   ETrackedPropertyError err;
   sys->GetStringTrackedDeviceProperty(0,prop,label,sizeof label,&err);
   if(err==TrackedProp_Success){id+=label;id+=" ";}
  }
 }
 panelSize(id,w,h);
}
#endif
void panelSize(std::string id,UINT& w,UINT& h){
 std::string name;
 fprintf(stderr,"Headset: %s recommended %ux%u\n",id.c_str(),w,h);
 for(unsigned char c:id)if(isalnum(c))name+=char(tolower(c));
 auto has=[&](const char* q){return name.find(q)!=std::string::npos;};
 if(has("quest3s")||has("quest2")){w=1832;h=1920;}
 else if(has("quest3")){w=2064;h=2208;}
 else if(max(w,h)>4096){double scale=4096.0/max(w,h);w=UINT(w*scale);h=UINT(h*scale);}
}
