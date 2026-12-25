#pragma once
struct IndexInput {
 XrActionSet set{};
 XrPath hands[2]{};
 XrSpace grip[2]{};
 XrAction actions[17]{};
 bool ready=false,refresh=true;
 int last[2]{-1,-1},current[2]{};
 // Numeric IDs are shared with index.js and saved calibration keys.
 enum Family {Index,Touch,Pro,Plus,Neo,Pico,Ultra,Frame};
 struct Profile {const char* path;const char* extension;bool enabled=false;XrPath id=XR_NULL_PATH;};
 Profile profiles[8]={
  {"/interaction_profiles/valve/index_controller",nullptr,true},
  {"/interaction_profiles/oculus/touch_controller",nullptr,true},
  {"/interaction_profiles/facebook/touch_controller_pro",XR_FB_TOUCH_CONTROLLER_PRO_EXTENSION_NAME},
  {"/interaction_profiles/meta/touch_controller_plus",XR_META_TOUCH_CONTROLLER_PLUS_EXTENSION_NAME},
  {"/interaction_profiles/bytedance/pico_neo3_controller",XR_BD_CONTROLLER_INTERACTION_EXTENSION_NAME},
  {"/interaction_profiles/bytedance/pico4_controller",XR_BD_CONTROLLER_INTERACTION_EXTENSION_NAME},
  {"/interaction_profiles/bytedance/pico_ultra_controller_bd",XR_BD_ULTRA_CONTROLLER_INTERACTION_EXTENSION_NAME},
  {"/interaction_profiles/valve/frame_controller_valve","XR_VALVE_frame_controller_interaction"}
 };
 void extensions(std::vector<const char*>& names){
  uint32_t count=0;
  if(XR_FAILED(xrEnumerateInstanceExtensionProperties(nullptr,0,&count,nullptr))||!count)return;
  std::vector<XrExtensionProperties> list(count,{XR_TYPE_EXTENSION_PROPERTIES});
  if(XR_FAILED(xrEnumerateInstanceExtensionProperties(nullptr,count,&count,list.data())))return;
  for(auto& e:list){
   bool used=false;
   for(auto& p:profiles)if(p.extension&&!strcmp(e.extensionName,p.extension)){
    p.enabled=true;
    if(!used)names.push_back(p.extension);
    used=true;
   }
  }
 }
 bool suggest(XrInstance instance,int id){
  auto& p=profiles[id];
  XR_OK(xrStringToPath(instance,p.path,&p.id));
  const char* user[]={"/user/hand/left","/user/hand/right"};
  const char* paths[]={"grip/pose","squeeze/force","trigger/value","thumbstick","thumbstick/click","a/click","b/click","trackpad","trackpad/force","squeeze/value","menu/click","view/click","shoulder/click","dpad_up/click","dpad_down/click","dpad_left/click","dpad_right/click"};
  XrActionSuggestedBinding bindings[34]{};
  uint32_t n=0;
  for(int i=0;i<2;++i)for(int k=0;k<17;k++){
   const char* path=paths[k];
   if(id==Index&&k>=10)continue;
   if(id!=Index&&(k==1||k==7||k==8))continue;
   if(id==Frame){
    if((k==10&&!i)||(k==11&&i)||((k==13||k==14)&&i))continue;
   }else if(k>10||(k==10&&i))continue;
   if(!i&&id!=Index&&(k==5||k==6)){
    if(id==Frame)continue;
    path=k==5?"x/click":"y/click";
   }
   if(id==Frame&&i&&k>=15)path=k==15?"x/click":"y/click";
   char full[128];sprintf_s(full,"%s/input/%s",user[i],path);
   auto& b=bindings[n++];b.action=actions[k];XR_OK(xrStringToPath(instance,full,&b.binding));
  }
  XrInteractionProfileSuggestedBinding profile{XR_TYPE_INTERACTION_PROFILE_SUGGESTED_BINDING};
  profile.interactionProfile=p.id;
  profile.countSuggestedBindings=n;profile.suggestedBindings=bindings;
  XR_OK(xrSuggestInteractionProfileBindings(instance,&profile));
  fprintf(stderr,"Bindings accepted: %s (%u)\n",p.path,n);
  return true;
 }
 bool setup(XrInstance instance,XrSession session){
  XrActionSetCreateInfo si{XR_TYPE_ACTION_SET_CREATE_INFO};
  strcpy_s(si.actionSetName,"driving");strcpy_s(si.localizedActionSetName,"Driving");
  XR_OK(xrCreateActionSet(instance,&si,&set));
  XR_OK(xrStringToPath(instance,"/user/hand/left",&hands[0]));
  XR_OK(xrStringToPath(instance,"/user/hand/right",&hands[1]));
  const char* names[]={"hand","steering_grip","pedal","stick","stick_click","a","b","pad","pad_force","squeeze","menu","view","shoulder","dpad_up","dpad_down","left_or_x","right_or_y"};
  for(int k=0;k<17;k++){
   XrActionCreateInfo a{XR_TYPE_ACTION_CREATE_INFO};
   strcpy_s(a.actionName,names[k]);strcpy_s(a.localizedActionName,names[k]);
   a.actionType=k==0?XR_ACTION_TYPE_POSE_INPUT:(k==3||k==7)?XR_ACTION_TYPE_VECTOR2F_INPUT:
     ((k>=4&&k<=6)||k>=10)?XR_ACTION_TYPE_BOOLEAN_INPUT:XR_ACTION_TYPE_FLOAT_INPUT;
   a.countSubactionPaths=2;a.subactionPaths=hands;
   XR_OK(xrCreateAction(set,&a,&actions[k]));
  }
  bool any=false;
  for(int id=0;id<8;id++)if(profiles[id].enabled){
   if(suggest(instance,id))any=true;
   else fprintf(stderr,"Profile unavailable: %s\n",profiles[id].path);
  }
  if(!any)return false;
  XrSessionActionSetsAttachInfo attach{XR_TYPE_SESSION_ACTION_SETS_ATTACH_INFO};
  attach.countActionSets=1;attach.actionSets=&set;
  XR_OK(xrAttachSessionActionSets(session,&attach));
  for(int i=0;i<2;i++){
   XrActionSpaceCreateInfo space{XR_TYPE_ACTION_SPACE_CREATE_INFO};
   space.action=actions[0];space.subactionPath=hands[i];space.poseInActionSpace.orientation.w=1;
   XR_OK(xrCreateActionSpace(session,&space,&grip[i]));
  }
  fprintf(stderr,"Motion actions attached\n");return ready=true;
 }
 void sample(XrSession session,XrSpace local,XrTime time,float (&data)[2][20],float (&extra)[4]){
  memset(data,0,sizeof data);memset(extra,0,sizeof extra);
  if(!ready)return;
  XrActiveActionSet active{set,XR_NULL_PATH};
  XrActionsSyncInfo sync{XR_TYPE_ACTIONS_SYNC_INFO};sync.countActiveActionSets=1;sync.activeActionSets=&active;
  if(xrSyncActions(session,&sync)!=XR_SUCCESS)return;
  for(int i=0;i<2;i++){
   if(refresh){
    XrInteractionProfileState state{XR_TYPE_INTERACTION_PROFILE_STATE};
    if(XR_SUCCEEDED(xrGetCurrentInteractionProfile(session,hands[i],&state))&&state.interactionProfile){
     for(int id=0;id<8;id++)if(profiles[id].id==state.interactionProfile){
      current[i]=id;
      fprintf(stderr,"%s profile: %s\n",i?"Right":"Left",profiles[id].path);
     }
    }
   }
   extra[i]=float(current[i]);
   float* v=data[i];
   XrActionStateGetInfo q{XR_TYPE_ACTION_STATE_GET_INFO};q.subactionPath=hands[i];
   q.action=actions[0];
   XrActionStatePose pose{XR_TYPE_ACTION_STATE_POSE};
   XrSpaceLocation loc{XR_TYPE_SPACE_LOCATION};
   constexpr auto flags=XR_SPACE_LOCATION_POSITION_VALID_BIT|XR_SPACE_LOCATION_POSITION_TRACKED_BIT;
   if(xrGetActionStatePose(session,&q,&pose)==XR_SUCCESS&&pose.isActive&&
     XR_SUCCEEDED(xrLocateSpace(grip[i],local,time,&loc))&&(loc.locationFlags&flags)==flags){
    const auto& rot=loc.pose.orientation;v[16]=rot.x;v[17]=rot.y;v[18]=rot.z;v[19]=rot.w;v[0]=1;v[1]=loc.pose.position.x;v[2]=loc.pose.position.y;v[3]=loc.pose.position.z;
   }
   for(int k=1,j=4;k<10;k++){
    q.action=actions[k];
    if(k==3||k==7){
     XrActionStateVector2f state{XR_TYPE_ACTION_STATE_VECTOR2F};
     if(xrGetActionStateVector2f(session,&q,&state)==XR_SUCCESS&&state.isActive){
      v[j]=state.currentState.x;v[j+1]=state.currentState.y;v[15]=1;
     }j+=2;
    }else if(k>=4&&k<=6){
     XrActionStateBoolean state{XR_TYPE_ACTION_STATE_BOOLEAN};
     if(xrGetActionStateBoolean(session,&q,&state)==XR_SUCCESS&&state.isActive)v[j]=float(state.currentState);
     j++;
    }else{
     XrActionStateFloat state{XR_TYPE_ACTION_STATE_FLOAT};
     if(xrGetActionStateFloat(session,&q,&state)==XR_SUCCESS&&state.isActive)v[j]=state.currentState;
     j++;
    }
   }
   if(current[i]!=Index){
    v[4]=v[14];
    int bits=0;
    for(int k=10;k<17;k++){
     q.action=actions[k];
     XrActionStateBoolean b{XR_TYPE_ACTION_STATE_BOOLEAN};
     if(xrGetActionStateBoolean(session,&q,&b)==XR_SUCCESS&&b.isActive&&b.currentState)bits|=1<<(k-10);
    }
    extra[2+i]=float(bits);
   }
   const int mode=int(v[0])+2*int(v[15]);
   if(mode!=last[i]){last[i]=mode;fprintf(stderr,"Motion %s tracked=%d inputs=%d\n",i?"right":"left",int(v[0]),int(v[15]));}
  }
  refresh=false;
 }
};



